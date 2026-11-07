# Elarus — market intelligence & AI recommendations for big bikes in Vietnam

Capstone project (COMP1682.1). A web platform for motorcycles ≥200cc sold through official
distributors in Vietnam: browse and compare 212 models with their official listed prices, price
history and standard equipment, read the market picture (180 models: those on sale and
discontinued ones that nothing replaces), and ask an AI consultant (English or Vietnamese) for
recommendations grounded in the data.

The data are frozen at the crawl of 30 October 2026. The site runs locally; it is not deployed.

## Architecture

A crawler (separate repository) writes two CSV files; `scripts/pipeline/` cleans and loads them
into Supabase; the notebooks analyse the data and write back price tiers and valuations; the
React frontend reads the database views directly; a FastAPI service answers the AI consultant
with Gemini. The parts, the data flow and the rules between them are described in
[`docs/architecture.md`](docs/architecture.md); the database schema in [`docs/erd.md`](docs/erd.md).

| Page | What it shows | Data |
|---|---|---|
| `/` | headline figures and the bikes priced lowest for their specifications | `v_models_market` |
| `/catalog` | all models as cards or a sortable table, filters, charts; pick up to 3 bikes to compare | `v_models_analysis` |
| `/bike/:model_key` | one model: image, specifications, standard equipment, market position, price history, similar bikes | `v_models_analysis`, `price_history` |
| `/compare` | up to 3 models side by side: price and its history, valuation, specifications, equipment, sources; shareable `?bikes=` URL, `&diff=1` for differing rows only | `v_models_analysis`, `price_history` |
| `/market` | segment prices, price–performance tiers, spec-based valuation, price changes | `v_models_market`, `price_history` |
| `/consultant` | AI consultant: chat → ranked recommendations with reasons | FastAPI `/api/recommend` over `v_models_market` |
| `/privacy`, `/terms`, `/credits` | what is collected, terms of use, data and image sources | — |

Analysis and ML live in `notebooks/`: `00_data_preparation` (cleaning steps and checks),
`01_market_intel` (EDA with four research questions → `market_insights.md`, the consultant's
background knowledge), `02_ml_modeling` (K-Means price tiers), `03_price_regression` (Random
Forest valuation chosen from eight candidates under grouped out-of-fold scoring; Section 6 tests
standard equipment).

## Results at a glance

| Part | Result | Where |
|---|---|---|
| Dataset | 222 models from 15 brands, every value with its source page; 3,991 price observations on 28 dates (11 Jun – 30 Oct 2026) | notebook 00 |
| Spec cross-check | 1,090 crawled values against the author's register: 96.6 % agree | notebook 00 §2.4 |
| Market analysis | touring is the only segment priced apart (Kruskal–Wallis ε² 0.21); torque tracks price most closely (ρ 0.93); 7 of 145 tracked models changed price, all up | notebook 01 |
| Price tiers | K-Means, k = 4: entry 57 / mainstream 68 / performance 34 / heavyweight 19 | notebook 02 |
| Valuation | Random Forest on log price, chosen from 8 candidates (median baseline 288 M VND, linear 139 M); out-of-fold MAE 95–104 M VND over 5 fold splits, with models sharing a specification sheet kept in one fold; flags from the mean of the 5: 29 high / 130 in line / 19 low for their specs | notebook 03 |
| AI consultant | 12 scenarios, Claude with the equipment guard (8 Nov 2026): 34/35 rule checks, 0 invented bikes, 272/280 numbers match the database, 148/148 equipment mentions backed by the register. Gemini, the website's model, 8 Nov, before the guard: 11/12 answered (one dropped connection, now retried), 187/188 numbers, 88/91 equipment mentions (the three misses led to the guard) | `docs/rag_eval_report*.md` |
| What each part adds | same scenarios and needs: retrieval alone passes 22/24 pick checks, the full pipeline 23/24; Claude without the database names 3 bikes not sold here, states a price for 4 of 33 picks, gets 84 % of its numbers and 83 % of its equipment claims right | `docs/rag_ablation.md` |
| Retrieval weights | halving or raising any weight by half keeps 85–97 % of the 15 candidates; the top 3 stay candidates in 99–100 % of 504 profiles | `docs/retrieval_sensitivity.md` |
| Website | 13 pages × 4 widths × 2 languages: 0 layout overflow, 0 script errors, 0 broken images | `docs/site_check.md` |

## Setup

1. Python venv at the repo root: `python -m venv venv` then
   `venv/Scripts/python -m pip install -r requirements.txt`
2. Root `.env` (see `.env.example`): `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`,
   `SUPABASE_SECRET_KEY` (scripts only), `GEMINI_API_KEY` (backend only). `ANTHROPIC_API_KEY` is
   only needed to run the evaluation on Claude (see Tests); the website always uses Gemini.
3. `frontend/.env.local` (see `frontend/.env.example`): `VITE_SUPABASE_URL`,
   `VITE_SUPABASE_PUBLISHABLE_KEY`. **Never put an LLM key or a secret key here**: anything in the
   frontend bundle is public.
4. `cd frontend && npm install`

## Run (and demo)

```bash
# 1. RAG backend (repo root)
venv/Scripts/python -m uvicorn backend.main:app --port 8000
# 2. Frontend (frontend/) -> http://localhost:3000
npm run dev
```

Before a demo: open `http://127.0.0.1:8000/api/health` (should report 180 bikes), and keep the
day's Gemini quota for the live questions (about 20 requests per model per day on the free tier;
each question uses 2). Do not run the evaluation on Gemini that day.

## Tests

```bash
# offline unit tests: retrieval, anti-hallucination guardrails (invented bikes, unsupported equipment), model fallback, eval grader (no API calls)
venv/Scripts/python -m unittest discover -s backend/tests -t .
# end-to-end evaluation, 12 Vietnamese scenarios -> docs/rag_eval_report.md (~24 Gemini requests)
venv/Scripts/python -m backend.eval_rag
# the same on Claude, spending no Gemini quota (about USD 1) -> docs/rag_eval_report_anthropic.md
LLM_PROVIDER=anthropic venv/Scripts/python -m backend.eval_rag
# what retrieval and the language model each add: retrieval only / full pipeline / LLM without the database (Claude, ~USD 2) -> docs/rag_ablation.md
LLM_PROVIDER=anthropic venv/Scripts/python -m backend.ablation_rag
# how much the consultant's candidates depend on the hand-set retrieval weights (no API call) -> docs/retrieval_sensitivity.md
venv/Scripts/python -m backend.sensitivity_retrieval
# whole site in a real browser (dev server and backend running) -> docs/site_check.md
venv/Scripts/python scripts/checks/site_check.py
# phone and tablet screenshots -> docs/mobile_check/
venv/Scripts/python scripts/checks/mobile_check.py
# frontend types and build (frontend/)
npx tsc --noEmit && npx vite build
```

Gemini free tier: ~20 requests/day per model per project; when a model is out of quota or
overloaded the backend falls back through `GEMINI_FALLBACK_MODELS` (gemini-3.5-flash →
gemini-flash-latest → gemini-3-flash-preview → gemini-3.5-flash-lite).

## Data rules

Prices are official listed prices (VAT included, before registration fees and promotions).
"On request" (`Liên hệ`) is an answer, not a missing value. Unparseable values stay null —
nothing is estimated or invented. Equipment the register does not mention is "not stated",
never "absent". See `CLAUDE.md` for the full project context and decisions.
