"""The recommendation pipeline: extract needs -> retrieve candidates -> rank & explain -> validate."""
from __future__ import annotations

import logging
import re
import time
from functools import lru_cache

import httpx
from google import genai
from google.genai import errors as genai_errors
from google.genai import types

from backend.config import get_settings
from backend.models.schemas import (BikeCard, LlmAnswer, Recommendation, RecommendRequest,
                                    RecommendResponse, UserNeeds, WebSource)
from backend.rag import llm_anthropic, prompts
from backend.rag.catalog import Catalog, get_catalog, normalize
from backend.rag.equipment_guard import unsupported
from backend.rag.errors import LlmError, Overloaded, RateLimited
from backend.rag.retrieval import _mentioned, retrieve

log = logging.getLogger("elarus.rag")


__all__ = ["LlmError", "Overloaded", "RateLimited", "extract_needs", "recommend"]   # errors live in errors.py


@lru_cache(maxsize=1)
def _client() -> genai.Client:
    return genai.Client(api_key=get_settings().gemini_api_key)


RETRY_DELAYS = (2, 5)   # seconds before the 2nd and 3rd attempt on a 5xx


def _generate_any(models: list[str], system: str, contents: str, schema, thinking_budget: int | None, tools=None):
    """Try each model in turn, moving on when one is out of quota or overloaded. Returns
    (parsed, model). When every model is out of quota the error is daily only if every model hit
    its daily quota — one per-minute limit means a retry soon can succeed. When at least one model
    was overloaded rather than out of quota, the request fails as a service error."""
    daily, overloaded = [], False
    for i, model in enumerate(models):
        try:
            return _generate(model, system, contents, schema, thinking_budget, tools), model
        except (RateLimited, Overloaded) as e:
            if isinstance(e, RateLimited):
                daily.append(e.daily)
            else:
                overloaded = True
            if i == len(models) - 1:
                if overloaded:
                    raise LlmError(f"no model available (overloaded or out of quota): {', '.join(models)}") from e
                raise RateLimited(f"all models out of quota: {', '.join(models)}", daily=all(daily)) from e
            log.warning("%s, falling back to %s", e, models[i + 1])


def _generate(model: str, system: str, contents: str, schema, thinking_budget: int | None, tools=None):
    """With a schema, returns the parsed object. With schema=None (a search call: Gemini rejects
    tools together with JSON output), returns the raw response."""
    config = types.GenerateContentConfig(
        system_instruction=system,
        response_mime_type="application/json" if schema is not None else None,
        response_schema=schema,
        tools=tools,
        temperature=0.3,
        # only Gemini 2.x accepts thinking_budget; Gemini 3 rejects it, so use its default there
        thinking_config=(types.ThinkingConfig(thinking_budget=thinking_budget)
                         if thinking_budget is not None and model.startswith("gemini-2") else None),
    )
    for attempt in range(len(RETRY_DELAYS) + 1):
        try:
            resp = _client().models.generate_content(model=model, contents=contents, config=config)
        except Exception as e:  # network, quota, safety block…
            if getattr(e, "code", None) == 429:
                # the quota id names the window, e.g. GenerateRequestsPerDayPerProjectPerModel-FreeTier
                daily = "PerDay" in str(e)
                raise RateLimited(f"{model}: {'daily' if daily else 'per-minute'} quota exhausted",
                                  daily=daily) from e
            # 5xx, and a connection dropped mid-request ("Server disconnected without sending a
            # response"), are transient: retry, then let the caller fall back to the next model
            if isinstance(e, (genai_errors.ServerError, httpx.TransportError)):
                if attempt < len(RETRY_DELAYS):
                    log.warning("Gemini %s transient error (attempt %d): %s %s", model, attempt + 1,
                                getattr(e, "code", "?"), getattr(e, "status", ""))
                    time.sleep(RETRY_DELAYS[attempt])
                    continue
                raise Overloaded(f"{model}: {getattr(e, 'code', type(e).__name__)} {getattr(e, 'status', '')} after "
                                 f"{len(RETRY_DELAYS) + 1} attempts") from e
            raise LlmError(f"Gemini call failed ({model}): {e}") from e
        result = resp.parsed if schema is not None else (resp if resp.text else None)
        if result is not None:
            return result
        if attempt < len(RETRY_DELAYS):
            log.warning("Gemini returned no parsable JSON (attempt %d), retrying", attempt + 1)
            continue
        raise LlmError(f"Gemini returned no parsable JSON: {resp.text!r:.300}")


def _card(b: dict) -> BikeCard:
    return BikeCard(
        model_key=b["model_key"], brand=b["brand"], brand_label=b["brand_label"],
        model_name=b["model_name"], segment=b["segment"], category=b["category"],
        price_vnd=b["price_vnd"], price_status=b["price_status"],
        displacement_cc=b["displacement_cc"], horsepower_hp=b["horsepower_hp"],
        torque_nm=b["torque_nm"], weight_kg=b["weight_kg"], seat_height_mm=b["seat_height_mm"],
        tank_liter=b["tank_liter"], price_tier=b["price_tier"],
        price_value_flag=b["price_value_flag"], price_residual_pct=b["price_residual_pct"],
        model_status=b["model_status"], source_url=b.get("price_vnd_url") or b.get("source_url_crawl"),
    )


def extract_needs(messages: list[dict]) -> UserNeeds:
    """Step 1: structured needs from the whole conversation."""
    s = get_settings()
    if s.llm_provider == "anthropic":
        needs, _ = llm_anthropic.generate(s.anthropic_extract_model, prompts.EXTRACT_SYSTEM,
                                          prompts.extract_contents(messages), UserNeeds, effort="low")
    else:
        needs, _ = _generate_any([s.extract_model, *s.fallback_models], prompts.EXTRACT_SYSTEM,
                                 prompts.extract_contents(messages), UserNeeds, thinking_budget=None)
    return needs


def _maintenance_bike(bikes: list[dict], needs: UserNeeds) -> dict | None:
    """The one catalogue bike a servicing question is about, or None when it is not exactly one."""
    if len(needs.mentioned_models) != 1:
        return None
    keys = _mentioned(bikes, needs.mentioned_models)
    found = [b for b in bikes if b["model_key"] in keys]
    if len(found) > 1:      # "MT-09" also matches "MT-09 SP": take the exact name
        n = normalize(needs.mentioned_models[0])
        found = [b for b in found if n in (normalize(b["model_name"]), b["search_name"])]
    return found[0] if len(found) == 1 else None


def _plain(text: str) -> str:
    """The chat shows plain text, and the model does not reliably leave Markdown out."""
    text = re.sub(r"\*\*(.+?)\*\*", r"\1", text)
    return re.sub(r"^[ \t]*[*-][ \t]+", "• ", text, flags=re.M).strip()


def _web_sources(resp) -> list[WebSource]:
    """The pages Google Search returned for this answer (at most 5, no duplicates)."""
    candidates = getattr(resp, "candidates", None) or []
    meta = getattr(candidates[0], "grounding_metadata", None) if candidates else None
    out: dict[str, WebSource] = {}
    for chunk in getattr(meta, "grounding_chunks", None) or []:
        web = getattr(chunk, "web", None)
        url = getattr(web, "uri", None)
        if isinstance(url, str) and url.startswith(("https://", "http://")):
            out.setdefault(url, WebSource(title=getattr(web, "title", None) or url, url=url))
    return list(out.values())[:5]


def _maintenance(req: RecommendRequest, needs: UserNeeds, catalog: Catalog) -> RecommendResponse:
    """The only path with web access: one Google Search call about one catalogue bike. It is given
    the bike's name from the database, never the user's words, and nothing it finds reaches the
    ranking step or the database."""
    s = get_settings()
    text = prompts.maintenance_text(req.lang)

    def reply(content: str, model: str = "", sources: list[WebSource] | None = None) -> RecommendResponse:
        return RecommendResponse(reply=content, recommendations=[], follow_up_question=None, needs=needs,
                                 candidates_considered=0, dropped_picks=[], model=model, sources=sources or [])

    bike = _maintenance_bike(catalog.bikes, needs)
    if bike is None:
        return reply(text["ask"])
    if s.llm_provider != "gemini":     # Claude is for test runs of the ranking only
        return reply(text["unavailable"])
    name = f"{bike['brand_label']} {bike['model_name']}"
    # the main model only: on the free tier the fallback models answer 429 to any search call
    try:
        resp, model = _generate_any([s.gemini_model], prompts.maintenance_system(req.lang),
                                    prompts.maintenance_contents(bike), None, None,
                                    tools=[types.Tool(google_search=types.GoogleSearch())])
    except LlmError as e:              # the rest of the consultant still works: no error page
        log.warning("servicing-cost lookup failed: %s", e)
        return reply(text["unavailable"])
    sources = _web_sources(resp)
    if not sources:                    # no page behind the text: it would be the model's own guess
        return reply(text["none"].format(bike=name), model)
    return reply(f"{text['lead'].format(bike=name)}\n\n{_plain(resp.text)}", model, sources)


def recommend(req: RecommendRequest, needs: UserNeeds | None = None) -> RecommendResponse:
    """`needs` skips step 1 with needs extracted earlier (the ablation study gives every
    configuration the same needs, so that only the ranking differs)."""
    s = get_settings()
    catalog = get_catalog()
    messages = [m.model_dump() for m in req.messages]

    # 1. needs
    if needs is None:
        needs = extract_needs(messages)

    if needs.intent == "maintenance":
        return _maintenance(req, needs, catalog)

    # 2. retrieval (skipped for small talk)
    candidates = [] if needs.intent == "chitchat" else retrieve(catalog.bikes, needs, s.candidate_count)

    # 3. ranking + explanation
    rank_args = (prompts.rank_system(s.max_picks, req.lang),
                 prompts.rank_contents(messages, needs, candidates, catalog.insights), LlmAnswer)
    if s.llm_provider == "anthropic":
        answer, rank_model = llm_anthropic.generate(s.anthropic_model, *rank_args, effort="medium")
    else:
        answer, rank_model = _generate_any([s.gemini_model, *s.fallback_models], *rank_args,
                                           thinking_budget=s.rank_thinking_budget)

    # 4. validation: only candidates, no duplicates, facts from the DB, equipment from the register
    by_key = {c.bike["model_key"]: c for c in candidates}
    recs, dropped, seen, removed = [], [], set(), []

    def backed(texts: list[str], row: dict) -> list[str]:
        keep = [t for t in texts if not unsupported(t, row)]
        removed.extend(t for t in texts if t not in keep)
        return keep

    for p in answer.picks:
        c = by_key.get(p.model_key)
        if c is None or p.model_key in seen:
            dropped.append(p.model_key)
            continue
        seen.add(p.model_key)
        recs.append(Recommendation(
            bike=_card(c.bike), match_score=max(0, min(100, p.match_score)),
            headline=(backed([p.headline], c.bike) or [""])[0],
            reasons=backed(p.reasons[:4], c.bike), caveats=backed(p.caveats[:2], c.bike),
            retrieval_score=c.score,
        ))
        if len(recs) == s.max_picks:
            break
    if dropped:
        log.warning("dropped picks not in the candidate list: %s", dropped)
    if removed:
        log.warning("removed %d sentence(s) with equipment the register does not list: %s", len(removed), removed)

    return RecommendResponse(
        reply=answer.reply, recommendations=recs, follow_up_question=answer.follow_up_question,
        needs=needs, candidates_considered=len(candidates), dropped_picks=dropped,
        model=rank_model, removed_claims=removed,
    )
