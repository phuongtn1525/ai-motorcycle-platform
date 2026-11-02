"""Errors of the LLM calls, shared by every provider (Gemini in pipeline.py, Claude in
llm_anthropic.py) so the router maps them the same way whichever model answered."""
from __future__ import annotations


class LlmError(RuntimeError):
    pass


class RateLimited(LlmError):
    """Quota or rate limit exhausted (HTTP 429). Retrying within the same request is pointless.
    `daily` = the per-day quota is gone (wait until tomorrow), else the per-minute one is."""

    def __init__(self, message: str, daily: bool = False):
        super().__init__(message)
        self.daily = daily


class Overloaded(LlmError):
    """The model kept answering 5xx (e.g. 503 "high demand", 529 overloaded) through every retry.
    Another model may well be up, so the caller moves on to the next one."""
