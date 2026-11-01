"""Smoke test of the Gemini key and models used by the RAG backend (google-genai SDK).

    venv/Scripts/python scripts/checks/test_gemini.py

Costs one request per model — mind the free-tier quota (gemini-2.5-flash: ~20/day).
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from backend.config import get_settings  # noqa: E402
from google import genai  # noqa: E402



def main() -> None:
    s = get_settings()
    client = genai.Client(api_key=s.gemini_api_key)
    for model in dict.fromkeys([s.gemini_model, s.extract_model, *s.fallback_models]):
        try:
            r = client.models.generate_content(model=model, contents="Reply with the single word: ok")
            print(f"OK    {model:28s} -> {r.text.strip()[:20]!r}")
        except Exception as e:
            print(f"FAIL  {model:28s} -> {getattr(e, 'code', '')} {str(e)[:120]}")


if __name__ == "__main__":   # importing the module must not spend quota
    main()
