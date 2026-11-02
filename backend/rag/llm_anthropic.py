"""Claude as the LLM of the RAG pipeline (LLM_PROVIDER=anthropic in the root .env).

Same contract as the Gemini path in pipeline.py: one call with a system prompt, one user turn and
a pydantic schema, returning the validated object and the model that answered. Errors are mapped
to backend.rag.errors so the router treats both providers alike.
"""
from __future__ import annotations

import logging
from functools import lru_cache

import anthropic

from backend.config import get_settings
from backend.rag.errors import LlmError, Overloaded, RateLimited

log = logging.getLogger("elarus.rag")

# server-side refusal fallback: on a policy decline the API re-runs the request on another model
# inside the same call. Offered on the Opus / Sonnet line, not on Haiku.
FALLBACK_BETA = "server-side-fallback-2026-07-01"


@lru_cache(maxsize=1)
def _client() -> anthropic.Anthropic:
    # the SDK itself retries 408 / 409 / 429 / 5xx and connection errors (2 retries, backoff)
    return anthropic.Anthropic(api_key=get_settings().anthropic_api_key, timeout=120.0)


def generate(model: str, system: str, contents: str, schema, effort: str):
    """Returns (parsed, model that answered)."""
    kwargs = {}
    if not model.startswith("claude-haiku"):
        kwargs = {"betas": [FALLBACK_BETA], "fallbacks": "default"}
    try:
        resp = _client().beta.messages.parse(
            model=model,
            max_tokens=16000,
            system=system,
            messages=[{"role": "user", "content": contents}],
            output_format=schema,
            output_config={"effort": effort},
            **kwargs,
        )
    except anthropic.RateLimitError as e:
        raise RateLimited(f"{model}: rate limited ({e.message})") from e
    except (anthropic.InternalServerError, anthropic.APIConnectionError) as e:
        # 5xx including 529 overloaded, or the network, after the SDK's own retries
        raise Overloaded(f"{model}: {type(e).__name__} after retries") from e
    except anthropic.APIStatusError as e:
        raise LlmError(f"Claude call failed ({model}): {e.status_code} {e.message}") from e

    if resp.stop_reason == "refusal":
        category = getattr(resp.stop_details, "category", None) if resp.stop_details else None
        raise LlmError(f"Claude declined the request ({resp.model}, category {category})")
    if resp.stop_reason == "max_tokens" or resp.parsed_output is None:
        raise LlmError(f"Claude returned no complete JSON ({resp.model}, stop {resp.stop_reason})")
    log.info("Claude %s: %d in / %d out tokens", resp.model, resp.usage.input_tokens, resp.usage.output_tokens)
    return resp.parsed_output, resp.model
