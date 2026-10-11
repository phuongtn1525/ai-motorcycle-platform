"""Backend settings, read from the root .env (the same file the scripts use).

The Gemini key lives ONLY here, on the server. It must never reach the frontend bundle.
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
    gemini_api_key: str
    supabase_url: str
    supabase_key: str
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
    missing = [n for n in ("GEMINI_API_KEY", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY") if not _env(n)]
    if missing:
        raise RuntimeError(f"Missing in {ROOT / '.env'}: {', '.join(missing)}")
    key = _env("SUPABASE_PUBLISHABLE_KEY")
    if key.startswith("sb_secret_"):
        # the RAG layer only reads; a secret key would bypass RLS for no reason
        raise RuntimeError("SUPABASE_PUBLISHABLE_KEY holds a secret key — use the sb_publishable_ key.")
    return Settings(
        gemini_api_key=_env("GEMINI_API_KEY"),
        supabase_url=_env("SUPABASE_URL").rstrip("/"),
        supabase_key=key,
        gemini_model=_env("GEMINI_MODEL", "gemini-2.5-flash"),
        extract_model=_env("GEMINI_EXTRACT_MODEL", "gemini-3.5-flash-lite"),
        fallback_models=tuple(m.strip() for m in _env("GEMINI_FALLBACK_MODELS", "gemini-3.5-flash,gemini-flash-latest,gemini-3-flash-preview,gemini-3.5-flash-lite").split(",") if m.strip()),
    )
