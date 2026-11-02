"""Backend settings, read from the root .env (the same file the scripts use).

The LLM keys (Gemini, Claude) live ONLY here, on the server. They must never reach the frontend
bundle. LLM_PROVIDER picks the provider: "gemini" (default) or "anthropic".
"""
from __future__ import annotations

import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]
load_dotenv(ROOT / ".env", override=True)


def _env(name: str, default: str | None = None) -> str | None:
    val = os.getenv(name, default)
    if val is None:
        return None
    return val.strip().strip('"').strip("'") or default


@dataclass(frozen=True)
class Settings:
    gemini_api_key: str | None
    supabase_url: str
    supabase_key: str
    llm_provider: str = "gemini"
    anthropic_api_key: str | None = None
    anthropic_model: str = "claude-opus-5-5"            # ranking + explanation
    anthropic_extract_model: str = "claude-haiku-5-5"   # needs extraction, a parsing job
    gemini_model: str = "gemini-2.5-flash"          # ranking + explanation (the spec's model)
    # needs extraction is a simple parsing job: a lite model keeps it fast, and its free-tier
    # quota is counted separately from gemini-2.5-flash (5 requests/minute on the free tier)
    extract_model: str = "gemini-3.5-flash-lite"
    # tried in order when a model is out of quota: the free tier allows only ~20 requests/day
    # per model, and each model has its own quota. The lite model is the last resort.
    fallback_models: tuple[str, ...] = ("gemini-3.5-flash", "gemini-flash-latest",
                                        "gemini-3-flash-preview", "gemini-3.5-flash-lite")
    rank_thinking_budget: int = 1024
    catalog_ttl_seconds: int = 600
    candidate_count: int = 15
    max_picks: int = 5
    insights_path: Path = ROOT / "notebooks" / "market_insights.md"
    cors_origins: tuple[str, ...] = ("http://localhost:3000", "http://127.0.0.1:3000")


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    provider = (_env("LLM_PROVIDER", "gemini") or "gemini").lower()
    if provider not in ("gemini", "anthropic"):
        raise RuntimeError(f"LLM_PROVIDER must be gemini or anthropic, not {provider!r}")
    key_name = "ANTHROPIC_API_KEY" if provider == "anthropic" else "GEMINI_API_KEY"
    missing = [n for n in (key_name, "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY") if not _env(n)]
    if missing:
        raise RuntimeError(f"Missing in {ROOT / '.env'}: {', '.join(missing)}")
    key = _env("SUPABASE_PUBLISHABLE_KEY")
    if key.startswith("sb_secret_"):
        # the RAG layer only reads; a secret key would bypass RLS for no reason
        raise RuntimeError("SUPABASE_PUBLISHABLE_KEY holds a secret key — use the sb_publishable_ key.")
    return Settings(
        gemini_api_key=_env("GEMINI_API_KEY"),
        llm_provider=provider,
        anthropic_api_key=_env("ANTHROPIC_API_KEY"),
        anthropic_model=_env("ANTHROPIC_MODEL", "claude-opus-5-5"),
        anthropic_extract_model=_env("ANTHROPIC_EXTRACT_MODEL", "claude-haiku-5-5"),
        supabase_url=_env("SUPABASE_URL").rstrip("/"),
        supabase_key=key,
        gemini_model=_env("GEMINI_MODEL", "gemini-2.5-flash"),
        extract_model=_env("GEMINI_EXTRACT_MODEL", "gemini-3.5-flash-lite"),
        fallback_models=tuple(m.strip() for m in _env("GEMINI_FALLBACK_MODELS", "gemini-3.5-flash,gemini-flash-latest,gemini-3-flash-preview,gemini-3.5-flash-lite").split(",") if m.strip()),
    )
