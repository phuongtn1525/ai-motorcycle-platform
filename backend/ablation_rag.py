"""Ablation of the consultant: what do retrieval and the language model each contribute?

    LLM_PROVIDER=anthropic venv/Scripts/python -m backend.ablation_rag      (repo root)

Three configurations answer the twelve scenarios of backend/eval_rag.py. All three receive the
SAME needs, extracted once per scenario, so only the choice of bikes differs:

  (a) retrieval only   the top bikes of the deterministic retrieval score, no language model;
  (b) full pipeline    retrieval, then the language model ranks and explains the candidates
                       (what the website does);
  (c) closed book      the language model recommends from its own knowledge, with no database,
                       and states each bike's Vietnamese price and specifications itself.

(c) is graded by matching each named bike to the 180 models of v_models_market and running the
graders of eval_rag.py on the matched rows: the scenario checks on the picks, the numbers in the
text against the database, the equipment claims against the register. It also reports how many
picks are bikes on sale in the dataset at all and how far its stated prices are from the listed
ones. Runs on Claude (Claude Code's test provider), not on the website's Gemini quota: about
36 calls, roughly USD 2. Output: docs/rag_ablation.md.
"""
from __future__ import annotations

import difflib
import re
import inspect
import statistics
import time
from pathlib import Path

from pydantic import BaseModel

from backend.config import get_settings
from backend.eval_rag import CASES, equipment_claims, grounding
from backend.models.schemas import (Recommendation, RecommendRequest, RecommendResponse,
                                    UserNeeds)
from backend.rag import llm_anthropic
from backend.rag.catalog import get_catalog, normalize
from backend.rag.pipeline import _card, extract_needs, recommend
from backend.rag.retrieval import retrieve

REPORT = Path(__file__).resolve().parents[1] / "docs" / "rag_ablation.md"
SPEC_FIELDS = ["displacement_cc", "horsepower_hp", "torque_nm", "weight_kg", "seat_height_mm"]

CLOSED_SYSTEM = """\
You are a motorcycle advisor for the official Vietnamese big-bike market (≥200cc). Answer in
natural, friendly, professional VIETNAMESE. You have no database: answer from your own knowledge.

1. Recommend only bikes sold new through the official distributors in Vietnam today. Give each
   pick's brand and model name as the distributor lists it.
2. For each pick give its official listed price in Vietnam in VND (VAT included, before
   registration fees and promotions) and its specifications: displacement (cc), power (HP),
   torque (Nm), weight (kg), seat height (mm). If you do not know a value, leave it null rather
   than guess.
3. For intent "recommend": pick the 3 best bikes (up to {max_picks} if the needs are broad; fewer
   if only fewer really fit). Order by fit; match_score 0-100. For "compare": pick the bikes
   being compared. For "question"/"chitchat": answer in `reply` and leave `picks` empty unless a
   bike is directly relevant.
4. reasons: 2-4 short Vietnamese bullet sentences tied to the user's needs and to concrete
   numbers (cc, HP, Nm, kg, seat height, price). caveats: 0-2 honest drawbacks for this user.
   headline: one short Vietnamese line (≤ 12 words) on why the bike fits.
5. A beginner should not be steered to >100 HP bikes; mention seat height when the user is short.
6. `reply`: 2-4 Vietnamese sentences summarising the advice. If key information is missing
   (budget, purpose or experience), still recommend AND set `follow_up_question` to ONE short
   Vietnamese question; else null.
"""


class ClosedPick(BaseModel):
    brand: str
    model_name: str
    price_vnd: int | None = None
    displacement_cc: float | None = None
    horsepower_hp: float | None = None
    torque_nm: float | None = None
    weight_kg: float | None = None
    seat_height_mm: float | None = None
    match_score: int
    headline: str
    reasons: list[str]
    caveats: list[str]


class ClosedAnswer(BaseModel):
    reply: str
    picks: list[ClosedPick]
    follow_up_question: str | None = None


def is_pick_check(fn) -> bool:
    """The scenario checks on the picks; checks on the extracted needs are the same for all three
    configurations (they share the needs) and are left out of the comparison."""
    src = inspect.getsource(fn)
    return "picks(r)" in src or "recommendations" in src or "equipment_claims" in src


def _key(text: str) -> str:
    return normalize(text.replace("+", " plus "))      # "Monster+" must not become "Monster"


def match(bikes: list[dict], brand: str, model: str) -> dict | None:
    """The catalogue row a free-text bike name refers to, or None. Conservative: two names whose
    numbers differ ("Ninja 400" / "Ninja 500") never match. Every match is listed in the report."""
    nb = normalize(brand)
    pk = _key(model)
    if pk.startswith(nb):
        pk = pk[len(nb):]
    p_digits = set(re.findall(r"\d+", model))
    found = []
    for b in bikes:
        lb = normalize(b["brand_label"])
        if not (lb in nb or nb in lb or normalize(b["brand"]) in nb):
            continue
        mk = _key(b["model_name"])
        if mk.startswith(lb):
            mk = mk[len(lb):]
        b_digits = set(re.findall(r"\d+", b["model_name"]))
        if p_digits and b_digits and not p_digits & b_digits:
            continue
        sm = difflib.SequenceMatcher(None, pk, mk)
        common = sm.find_longest_match(0, len(pk), 0, len(mk)).size
        if mk in pk or pk in mk or common >= 8 or sm.ratio() >= 0.75:
            found.append((round(sm.ratio(), 3), b["model_status"] == "continued", b["model_key"], b))
    return max(found, key=lambda x: x[:3])[3] if found else None


def within(claimed, actual, rel: float, abs_: float) -> bool:
    return claimed is not None and actual is not None and abs(claimed - actual) <= max(rel * actual, abs_)


def response(needs: UserNeeds, recs: list[Recommendation], reply: str = "", model: str = "") -> RecommendResponse:
    return RecommendResponse(reply=reply, recommendations=recs, follow_up_question=None, needs=needs,
                             candidates_considered=0, dropped_picks=[], model=model)


def main() -> None:
    s = get_settings()
    assert s.llm_provider == "anthropic", "run with LLM_PROVIDER=anthropic (the website's Gemini quota is kept)"
    cat = get_catalog(force=True)
    bikes, rows = cat.bikes, cat.by_key()
    stats = {c: {"cases": 0, "picks": 0, "checks": 0, "passed": 0, "g_ok": 0, "g_n": 0, "e_ok": 0, "e_n": 0}
             for c in "abc"}
    closed = {"named": 0, "matched": 0, "stated": 0, "price_n": 0, "price_ok": 0, "price_err": [], "spec_n": 0, "spec_ok": 0}
    dropped_b, removed_b, detail = 0, 0, []

    for case in CASES:
        checks = [(label, fn) for label, fn in case.checks if is_pick_check(fn)]
        msgs = [dict(m) for m in case.messages]
        needs = extract_needs(msgs)

        # (a) retrieval only
        cands = [] if needs.intent == "chitchat" else retrieve(bikes, needs, s.candidate_count)
        ra = response(needs, [Recommendation(bike=_card(c.bike), match_score=round(c.score), headline="",
                                             reasons=[], caveats=[], retrieval_score=c.score)
                              for c in cands[: s.max_picks]])
        # (b) full pipeline with the same needs
        rb = recommend(RecommendRequest(messages=msgs), needs=needs)
        dropped_b += len(rb.dropped_picks)
        removed_b += len(rb.removed_claims)
        # (c) closed book
        t = time.time()
        ans, model_c = llm_anthropic.generate(
            s.anthropic_model, CLOSED_SYSTEM.format(max_picks=s.max_picks),
            "CONVERSATION:\n" + "\n".join(f"{m['role'].upper()}: {m['content']}" for m in msgs)
            + f"\n\nEXTRACTED NEEDS: {needs.model_dump_json(exclude_none=True)}", ClosedAnswer, effort="medium")
        recs_c, names_c = [], []
        for p in ans.picks[: s.max_picks]:
            closed["named"] += 1
            closed["stated"] += p.price_vnd is not None
            row = match(bikes, p.brand, p.model_name)
            names_c.append(f"{p.brand} {p.model_name}" + (f" → `{row['model_key']}`" if row else " → not in the dataset"))
            if row is None:
                continue
            closed["matched"] += 1
            if row["price_vnd"] is not None and p.price_vnd is not None:
                closed["price_n"] += 1
                closed["price_ok"] += within(p.price_vnd, row["price_vnd"], 0.05, 0)
                closed["price_err"].append(abs(p.price_vnd - row["price_vnd"]) / row["price_vnd"] * 100)
            for f in SPEC_FIELDS:
                if getattr(p, f) is not None and row[f] is not None:
                    closed["spec_n"] += 1
                    closed["spec_ok"] += within(getattr(p, f), row[f], 0.02, 1.0)
            recs_c.append(Recommendation(bike=_card(row), match_score=p.match_score, headline=p.headline,
                                         reasons=p.reasons[:4], caveats=p.caveats[:2], retrieval_score=0))
        rc = response(needs, recs_c, ans.reply, model_c)

        line = [f"## {case.name}", "", f"**Input:** {case.messages[-1]['content']}", ""]
        for key, r, label in [("a", ra, "Retrieval only"), ("b", rb, "Full pipeline"), ("c", rc, "Closed book")]:
            st = stats[key]
            st["cases"] += 1
            st["picks"] += len(r.recommendations)
            res = [bool(fn(r)) for _, fn in checks]
            st["checks"] += len(res); st["passed"] += sum(res)
            g_ok, g_n, _ = grounding(r); e_ok, e_n, _ = equipment_claims(r, rows)
            st["g_ok"] += g_ok; st["g_n"] += g_n; st["e_ok"] += e_ok; st["e_n"] += e_n
            picks_txt = ", ".join(names_c) if key == "c" else \
                ", ".join(f"{x.bike.brand_label} {x.bike.model_name}" for x in r.recommendations)
            failed = [lbl for (lbl, _), ok in zip(checks, res) if not ok]
            line.append(f"- **{label}**: {picks_txt or '—'} · checks {sum(res)}/{len(res)}"
                        + (f" (failed: {'; '.join(failed)})" if failed else "")
                        + (f" · numbers {g_ok}/{g_n}" if g_n else "") + (f" · equipment {e_ok}/{e_n}" if e_n else ""))
        detail += line + [""]
        print(f"{case.name:28s} a {stats['a']['passed']}  b {stats['b']['passed']}  c {stats['c']['passed']}  "
              f"closed matched {closed['matched']}/{closed['named']}  {time.time() - t:.0f}s", flush=True)

    pct = lambda a, b: f"{a}/{b} ({a / b:.0%})" if b else "—"
    head = [
        "# RAG ablation: retrieval, language model, or both?",
        "",
        f"Generated by `backend/ablation_rag.py` on {time.strftime('%Y-%m-%d %H:%M')} with Claude "
        f"(`{s.anthropic_extract_model}` extracts the needs once per scenario, `{s.anthropic_model}` ranks or "
        "recommends). The twelve scenarios and graders are those of `backend/eval_rag.py`; all three "
        "configurations get the same extracted needs, so only the choice of bikes differs. Checks on the "
        "needs themselves are the same for all three and are left out.",
        "",
        "| | (a) Retrieval only | (b) Full pipeline (website) | (c) Closed book (no database) |",
        "|---|---|---|---|",
        "| Bikes recommended | " + " | ".join(str(stats[k]["picks"]) for k in "abc") + " |",
        f"| Bikes that exist in the dataset (on sale or not replaced) | {stats['a']['picks']} (all, by construction) | "
        f"{stats['b']['picks']} (all; {dropped_b} invented picks dropped by the guardrail) | "
        f"{pct(closed['matched'], closed['named'])} |",
        "| Scenario checks on the picks | " + " | ".join(pct(stats[k]["passed"], stats[k]["checks"]) for k in "abc") + " |",
        "| Numbers in the explanation that match the database | no text | "
        f"{pct(stats['b']['g_ok'], stats['b']['g_n'])} | {pct(stats['c']['g_ok'], stats['c']['g_n'])} |",
        "| Equipment claims backed by the register | no text | "
        f"{pct(stats['b']['e_ok'], stats['b']['e_n'])} after the guard, which removed {removed_b} sentence(s) | "
        f"{pct(stats['c']['e_ok'], stats['c']['e_n'])} (no guard) |",
        f"| Price stated by the model (the prompt allows null when unsure) | cards read the database | "
        f"cards read the database | {pct(closed['stated'], closed['named'])} |",
        f"| Stated price within 5 % of the listed price | cards read the database | cards read the database | "
        f"{pct(closed['price_ok'], closed['price_n'])}"
        + (f", median error {statistics.median(closed['price_err']):.0f} %" if closed["price_err"] else "") + " |",
        f"| Stated specifications within 2 % | cards read the database | cards read the database | "
        f"{pct(closed['spec_ok'], closed['spec_n'])} |",
        "",
        "In (c) a bike counts as existing when its name matches one of the 180 models of `v_models_market`; "
        "the scenario checks, numbers and equipment are then graded on the matched rows, and unmatched "
        "picks are left out of those three lines. (a) has no text, so only its picks are graded.",
        "",
    ]
    REPORT.write_text("\n".join(head + detail), encoding="utf-8")
    print("\n".join(head[6:16]))
    print(f"[written] {REPORT}")


if __name__ == "__main__":
    main()
