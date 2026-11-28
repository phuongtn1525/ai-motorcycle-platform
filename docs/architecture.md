# Architecture

Elarus is built as a chain of small parts that each own one job and hand over to the next
through a file or a database view. Nothing downstream reaches into the internals of a part
upstream: the web pages never see the scraper, the AI consultant never queries raw tables, and
the analysis notebooks write their results to files that are loaded by a separate step. This
document describes those parts, the direction in which data moves between them, and the rules
that keep the boundaries in place.

## The parts and their boundaries

| Part | Where | Owns | Hands over |
|---|---|---|---|
| Crawler | separate repository `web_scraper_project` | fetching the official Vietnamese pages, one canonical row per model, the quality gate | `canonical_master.csv`, `price_history.csv` |
| Data preparation | `scripts/pipeline/` | cleaning rules, derived columns, the superseded-model map, the load | rows in table `models` and `price_history` |
| Database | Supabase (PostgreSQL), `sql/` | storage, the populations as views, read-only access for the public key | views `v_models_clean`, `v_models_analysis`, `v_models_market` |
| Analysis and models | `notebooks/` | EDA, price tiers (K-Means), valuation (Random Forest) | `market_insights.md`, generated `sql/06`, `sql/07` |
| Web frontend | `frontend/` | the pages people use | nothing; it only reads |
| Recommendation API | `backend/` | the AI consultant | JSON answers to `/api/recommend` |
| Checks | `scripts/checks/`, `backend/tests/` | connection, layout, end-to-end and offline tests | reports in `docs/` |

## How data moves

```mermaid
flowchart LR
    subgraph crawl [web_scraper_project]
        sites[Official VN sites] --> scrapers[Brand scrapers] --> canon[build_canonical + validate]
    end
    canon -->|canonical_master.csv<br/>price_history.csv| prep[scripts/pipeline/prepare_for_db.py]
    prep -->|models_ready.csv| load[scripts/pipeline/load_to_supabase.py]
    load --> db[(Supabase: models, price_history)]
    db -->|v_models_analysis| nb[notebooks 02, 03]
    nb -->|sql/06, sql/07| db
    db -->|v_models_market| eda[notebook 01] -->|market_insights.md| api
    db -->|views, publishable key| web[frontend]
    db -->|v_models_market| api[backend: FastAPI + Gemini<br/>Claude for test runs only]
    web -->|/api/* via server.ts| api
```

Model years enter at the preparation step: `scripts/pipeline/extract_model_years.py` matches
the user's register of current models (`data/specs/All Brand Model.docx`) to the catalogue and
writes `data/specs/model_year_register.csv`, which `prepare_for_db.py` reads.
`scripts/pipeline/extract_equipment.py` reads the equipment sections of the same register into
`data/specs/equipment_register.csv` (14 tri-state flags per model), which `prepare_for_db.py`
copies into the `equip_*` columns added by `sql/11_add_equipment.sql`. The bike page shows the
equipment and the AI consultant may cite it, but it is not used in the price valuation or in
the consultant's retrieval score.

Every arrow is one of three things: a CSV file, a database view, or an HTTP call. A change on
one side of an arrow can be checked without running the other side. For example,
`prepare_for_db.py` can be re-run on the same CSV and must produce the same output byte for byte.

## Dependency rules

- Only the scripts in `scripts/pipeline/` write to the database, with the secret key from the
  root `.env`. The frontend uses the publishable key, which row-level security limits to reads.
- Readers use views, never the raw table. Each population (all clean models, models of 200 cc
  and above, the market without superseded models) is one view, so a rule such as "exclude
  superseded models" is written once in SQL and not repeated in every reader.
- The LLM keys (Gemini for the website, Claude for test runs) exist only on the server. The
  browser calls `/api/*`, which `frontend/server.ts` forwards to FastAPI; no key is ever in the
  frontend bundle.
- Generated files (`sql/06`, `sql/07`, `market_insights.md`, `notebooks/spec_crosscheck.md`) are
  never edited by hand. To change one, change the code that writes it.
- A value is either crawled from an official page, with its URL, or left empty. No part of the
  system estimates a price or a specification.

## Inside the recommendation API

The backend follows the same idea at a smaller scale: each layer depends only on the layers
below it.

| Layer | Files | Role |
|---|---|---|
| HTTP | `main.py`, `routers/recommend.py` | request handling, error codes, language of error messages |
| Contracts | `models/schemas.py` | request and response models, the JSON schemas Gemini must follow |
| Use case | `rag/pipeline.py` | extract needs, retrieve, rank and explain, validate; Gemini calls with the fallback chain |
| LLM providers | `rag/llm_anthropic.py`, `rag/errors.py` | Claude for test and evaluation runs (`LLM_PROVIDER=anthropic`); errors shared by both providers |
| Domain logic | `rag/retrieval.py`, `rag/prompts.py`, `rag/equipment_guard.py` | deterministic filters and scores; the instructions given to the model; which equipment claims the register backs |
| Data access | `rag/catalog.py`, `config.py` | the cached catalogue from `v_models_market`, settings from `.env` |

Retrieval is plain Python with no model call, so it is covered by offline tests
(`backend/tests/`). The language model only ranks the candidates that retrieval returns, may
name only the equipment the register lists for each candidate (a sentence that claims any other
tracked item is removed before the answer leaves the server), and every number shown on a
recommendation card is read from the database row, not from the model's text.

Asked what servicing a bike costs, the consultant makes one Google Search for that catalogue bike. The search receives the bike's name from the database, never the user's words; the answer is shown with its web sources, marked as unchecked, and never reaches the ranking step or the database.

## Inside the frontend

| Layer | Folder | Role |
|---|---|---|
| Pages | `src/pages/` | one component per route: home, catalogue, bike, compare, market, consultant; `legal/` holds privacy, terms and sources and credits |
| Components | `src/components/` | `layout/` (header, footer), `catalog/` (filters, table, card grid, charts, compare toggle), `BikeImage`, `LegalPage` |
| Shared logic | `src/lib/` | Supabase client and cached queries, display vocabulary and number formats, the EN/VN switch |

All source files are TypeScript. Pages may use components and shared logic; components do not
import pages; `lib/` imports neither.

## Repository map

```
ai-motorcycle-platform/
├── backend/                FastAPI recommendation API (see above) and its tests
├── data/
│   ├── raw/                hand-off files from the crawler (not in git)
│   ├── processed/          outputs of the preparation and the notebooks (not in git)
│   ├── specs/              the user's register (model years, equipment, spec check)
│   └── equipment/          equipment pilot workbook
├── docs/                   architecture, ERD, evaluation and check reports
├── frontend/               React + Vite + Tailwind v4, served by server.ts
├── notebooks/              00 preparation, 01 EDA, 02 tiers, 03 valuation, figures
├── scripts/
│   ├── db.py               shared Supabase helper
│   ├── pipeline/           prepare, load, spec cross-check, thumbnails
│   ├── checks/             connection, Gemini, whole-site check, mobile layout, consultant smoke test
│   └── equipment/          equipment pilot tools
└── sql/                    numbered migrations
```

## Checking that the parts still fit

| Check | Command | Needs |
|---|---|---|
| Retrieval, guardrails, fallback, eval grader | `venv/Scripts/python -m unittest discover -s backend/tests -t .` | nothing (offline, 29 tests) |
| Frontend types and build | `npm run lint` and `npx vite build` in `frontend/` | nothing |
| Database connection and keys | `venv/Scripts/python scripts/checks/test_connection.py` | `.env` |
| Whole site: overflow, script errors, failed requests, broken images | `venv/Scripts/python scripts/checks/site_check.py` | running site and backend |
| Pages on phone and tablet widths (screenshots) | `venv/Scripts/python scripts/checks/mobile_check.py` | running site |
| Consultant end to end | `venv/Scripts/python scripts/checks/smoke_test_consultant.py` | running site, 4 Gemini calls |
| Retrieval weight sensitivity | `venv/Scripts/python -m backend.sensitivity_retrieval` | database only, no LLM call |
| RAG evaluation | `venv/Scripts/python -m backend.eval_rag` | about 24 Gemini calls |
| RAG evaluation on Claude | `LLM_PROVIDER=anthropic venv/Scripts/python -m backend.eval_rag` | Claude key, about USD 1 |
| RAG ablation (retrieval only / full / no database) | `LLM_PROVIDER=anthropic venv/Scripts/python -m backend.ablation_rag` | Claude key, about USD 2 |
