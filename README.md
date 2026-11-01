# Elarus — market intelligence & AI recommendations for big bikes in Vietnam

Capstone project (COMP1682.1). A web platform for motorcycles ≥200cc sold through official
distributors in Vietnam: browse and compare 212 models with their official listed prices and
price history, read the market picture (180 models: those on sale and discontinued ones that
nothing replaces), and ask an AI consultant (English or Vietnamese) for recommendations grounded
in the data.

## Architecture

A crawler (separate repository) writes two CSV files; `scripts/pipeline/` cleans and loads them
into Supabase; the notebooks analyse the data and write back price tiers and valuations; the
React frontend reads the database views directly; a FastAPI service answers the AI consultant
with Gemini. The parts, the data flow and the rules between them are described in
[`docs/architecture.md`](docs/architecture.md); the database schema in [`docs/erd.md`](docs/erd.md).

| Page | What it shows | Data |
|---|---|---|
| `/` | headline figures and the bikes priced lowest for their specifications | `v_models_market` |
| `/catalog` | all models as cards or a sortable table, with filters and charts | `v_models_analysis` |
| `/bike/:model_key` | one model: image, specifications, market position, price history | `v_models_analysis`, `price_history` |
| `/compare` | up to 3 models side by side (shareable `?bikes=` URL) | `v_models_analysis` |
| `/market` | segment prices, price–performance tiers, spec-based valuation, price changes | `v_models_market`, `price_history` |
| `/consultant` | AI consultant: chat → ranked recommendations with reasons | FastAPI `/api/recommend` over `v_models_market` |

Analysis and ML live in `notebooks/`: `00_data_preparation` (cleaning steps and checks),
`01_market_intel` (EDA → `market_insights.md`, the consultant's background knowledge),
`02_ml_modeling` (K-Means price tiers), `03_price_regression` (Random Forest valuation,
out-of-fold).

## Setup

1. Python venv at the repo root: `python -m venv venv` then
   `venv/Scripts/python -m pip install -r requirements.txt`
2. Root `.env` (see `.env.example`): `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`,
   `SUPABASE_SECRET_KEY` (scripts only), `GEMINI_API_KEY` (backend only).
3. `frontend/.env.local` (see `frontend/.env.example`): `VITE_SUPABASE_URL`,
   `VITE_SUPABASE_PUBLISHABLE_KEY`. **Never put the Gemini key or a secret key here** — anything
   in the frontend bundle is public.
4. `cd frontend && npm install`

## Run

```bash
# 1. RAG backend (repo root)
venv/Scripts/python -m uvicorn backend.main:app --port 8000
# 2. Frontend (frontend/) -> http://localhost:3000
npm run dev
```

## Tests

```bash
# offline unit tests of retrieval + anti-hallucination guardrails (no API calls)
venv/Scripts/python -m unittest discover -s backend/tests -t .
# end-to-end RAG evaluation on 11 Vietnamese scenarios (~22 Gemini requests) -> docs/rag_eval_report.md
venv/Scripts/python -m backend.eval_rag
# Gemini key / model smoke test
venv/Scripts/python scripts/checks/test_gemini.py
```

Gemini free tier: ~20 requests/day per model per project; when a model is out of quota the
backend falls back through `GEMINI_FALLBACK_MODELS` (gemini-3.5-flash → gemini-flash-latest →
gemini-3-flash-preview → gemini-3.5-flash-lite).

## Data rules

Prices are official listed prices (VAT included, before registration fees and promotions).
"On request" (`Liên hệ`) is an answer, not a missing value. Unparseable values stay null —
nothing is estimated or invented. See `CLAUDE.md` for the full project context and decisions.
