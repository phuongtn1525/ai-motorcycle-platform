# Elarus database: entity-relationship diagram

The platform stores its data in one Supabase (PostgreSQL) project. The schema is small on
purpose: **two tables and six views**, built by the migrations `sql/01_schema.sql` to
`sql/11_add_equipment.sql`. The diagram below was checked against the live database on
2026-11-02 (`information_schema.columns`, `pg_constraint`, `pg_get_viewdef`), so every column,
type, key and view condition is what the database holds, not what the first migration planned.

`docs/erd.png` is rendered from the Mermaid source in this file (see "Re-rendering" at the end).

```mermaid
---
config:
  theme: neutral
  er:
    useMaxWidth: false
    entityPadding: 12
---
erDiagram
    direction LR

    models ||--o{ price_history : "has price observations"
    models |o..o{ models : "superseded_by"
    models ||..o| v_models_clean : "is_recommendable AND NOT needs_review"
    v_models_clean ||..o| v_models_analysis : "is_big_displacement"
    v_models_analysis ||..o| v_models_market : "NOT is_superseded"
    v_models_clean ||..|| v_models_priced : "adds price_effective_*"
    v_models_priced ||..o| v_segment_positioning : "price_effective_vnd IS NOT NULL"
    price_history ||..o| v_price_changes : "price_vnd IS NOT NULL"

    models["models (table, 1 row = 1 model)"] {
        bigint id PK "identity"
        text model_key UK "slug(brand)--slug(model)--year"
        text brand "15 lower-case brand slugs"
        text model_name "name as shown on the site"
        text model_name_raw "name as crawled"
        integer model_year "from the user's register; null for 39"
        text category "body style, 14 values"
        text segment "sport / naked / adventure / sport_touring / touring / cruiser / retro"
        text category_source "page type the category came from"
        numeric displacement_cc "(7,1)"
        smallint cylinders
        numeric horsepower_hp "(6,2)"
        numeric torque_nm "(6,2)"
        numeric weight_kg "(6,1)"
        text weight_type "wet / kerb / dry / unspecified"
        numeric seat_height_mm "(6,1)"
        numeric tank_liter "(5,2)"
        text displacement_cc_source "page type of the value"
        text cylinders_source
        text horsepower_hp_source
        text torque_nm_source
        text weight_kg_source
        text seat_height_mm_source
        text tank_liter_source
        bigint price_vnd "listed price, VAT included, 30 M to 3 bn"
        text price_status "official_listed / on_request / undetermined"
        text price_vnd_source "oem_vn / dealer_vn / oem_web_pdf / oem_foreign / static_fallback"
        bigint price_vnd_estimate "legacy, always null"
        text price_estimate_basis "legacy, always null"
        boolean estimate_is_weak "legacy, always false"
        boolean price_is_odd "price not a round thousand"
        numeric power_to_weight "(8,4) HP per kg"
        numeric price_per_cc "(12,1) VND per cc"
        text price_band "five price bands"
        text spec_source "site the specifications came from"
        text spec_source_market "vn or a foreign market"
        boolean spec_is_foreign
        text source_url_crawl "page the model was crawled from"
        text source_url_pdf "legacy, null"
        text pdf_notes "legacy, null"
        text match_status "crawl_only / matched / pdf_only"
        boolean is_recommendable "default true"
        boolean needs_review "true removes the row from every view"
        boolean flag_price "quality flags set upstream"
        boolean flag_torque
        boolean flag_range
        date scraped_at "date of the crawl"
        timestamptz created_at "default now()"
        timestamptz updated_at "kept by trigger trg_models_touch"
        boolean is_big_displacement "displacement_cc at least 200"
        text price_tier "entry / mid / premium / flagship (K-Means, notebook 02)"
        bigint price_predicted_vnd "Random Forest, out-of-fold (notebook 03)"
        numeric price_residual_pct "(7,2) listed vs predicted"
        text price_value_flag "overpriced / fair / underpriced"
        text model_status "continued / discontinued"
        text segment_main "legacy 5-group segment"
        text price_vnd_url "page the price came from"
        text backfilled_fields "spec fields back-filled upstream"
        boolean is_superseded "a newer model replaces it"
        text superseded_by FK "model_key of the successor (logical, no constraint)"
        text image_url "one official product image"
        text image_source_url "official page of the image"
        text equip_riding_modes "yes / no / ns from the register; null when not described"
        text equip_traction_control
        text equip_cornering_abs
        text equip_quickshifter
        text equip_cruise_control
        text equip_tft_display
        text equip_connectivity
        text equip_electronic_suspension
        text equip_heated_grips
        text equip_keyless
        text equip_tpms
        text equip_luggage_included
        text equip_brembo
        text equip_ohlins_suspension
        text equipment_list "the register's equipment lines"
        text equipment_source "register or null"
    }

    price_history["price_history (table, 1 row = 1 observation)"] {
        bigint id PK "identity"
        text model_key FK,UK "models.model_key, ON DELETE CASCADE"
        date observed_at UK "unique with model_key"
        bigint price_vnd "null when on request"
        text price_status "official_listed / on_request / undetermined"
        boolean price_is_odd
        text source_url "page the price was read from"
        timestamptz created_at "default now()"
    }

    v_models_clean["v_models_clean (view): all 78 columns of models"] {
    }
    v_models_analysis["v_models_analysis (view): same columns"] {
    }
    v_models_market["v_models_market (view): same columns"] {
    }

    v_models_priced["v_models_priced (view): 49 base columns +"] {
        bigint price_effective_vnd "COALESCE(price_vnd, price_vnd_estimate)"
        text price_effective_kind "listed / estimated / unknown"
    }

    v_segment_positioning["v_segment_positioning (view)"] {
        text segment
        text brand
        text model_key
        text model_name
        numeric displacement_cc
        bigint price_effective_vnd
        text price_effective_kind
        numeric price_pct_in_segment "percent_rank() within segment"
        numeric segment_avg_price "avg() within segment"
        numeric diff_vs_segment_avg
    }

    v_price_changes["v_price_changes (view)"] {
        text model_key
        date observed_at
        bigint price_vnd
        bigint prev_price_vnd "lag() per model, by observed_at"
        bigint delta_vnd "price_vnd minus prev_price_vnd"
    }
```

Solid line: a foreign key. Dotted lines: a view derived from the entity on the left, labelled
with its `WHERE` condition (each base row appears in the view at most once, hence `o|`). The
`superseded_by` line is a logical self-reference: the loader fills it from `SUPERSEDED_BY` in
`scripts/pipeline/prepare_for_db.py`, which asserts that every successor exists; there is no database
constraint on it.

## Why the schema is denormalised

The original project outline described a normalised schema (brands, models, specs, scores,
user tables). What was built is one wide `models` table with 78 columns, a long-format
`price_history` table and views. Three reasons:

- **One row per SKU is the natural unit of the data.** Every value is crawled from one official
  page per model, with its own provenance columns (`*_source`, `price_vnd_url`,
  `source_url_crawl`). Splitting specs from identity would only add a join with no new
  information, since no two models share a specification record.
- **The dataset is small.** 222 models and 3,991 price observations. The frontend reads the
  views directly through PostgREST; a single table keeps that to one request per page.
- **The populations are views, not copies.** Each exclusion used in the analysis (review,
  engine size, superseded models) is one readable `WHERE` clause. Nothing is deleted, and the
  website, the price models and the EDA can read different populations from the same rows.

The user-facing tables of the outline (accounts, garage, wishlist, admin) were not built: they
are out of scope.

## Tables

### `models`

One row per motorcycle SKU as listed by an official Vietnamese distributor. `model_key` is the
business key used everywhere (URLs, the price history, the ML outputs); `id` is a surrogate
identity column.

| Group | Columns |
|---|---|
| Identity | `model_key`, `brand`, `model_name`, `model_name_raw`, `model_year`, `category` (style), `segment` (7 groups), `segment_main` (legacy 5 groups), `model_status` |
| Specifications | `displacement_cc`, `cylinders`, `horsepower_hp`, `torque_nm`, `weight_kg` + `weight_type`, `seat_height_mm`, `tank_liter` |
| Price | `price_vnd`, `price_status`, `price_vnd_source` (page type), `price_vnd_url`, `price_is_odd` |
| Derived | `power_to_weight`, `price_per_cc`, `price_band`, `is_big_displacement` |
| Model outputs | `price_tier` (notebook 02), `price_predicted_vnd`, `price_residual_pct`, `price_value_flag` (notebook 03) |
| Market population | `is_superseded`, `superseded_by` |
| Image | `image_url`, `image_source_url` |
| Equipment (from the user's register) | 14 tri-state `equip_*` flags (`yes` / `no` / `ns` = not stated, never read as `no`), `equipment_list`, `equipment_source` |
| Provenance | one `<field>_source` per specification, `category_source`, `spec_source`, `spec_source_market`, `spec_is_foreign`, `source_url_crawl`, `match_status`, `backfilled_fields`, `scraped_at` |
| Quality control | `is_recommendable`, `needs_review`, `flag_price`, `flag_torque`, `flag_range` |
| Legacy (kept, always null or false) | `price_vnd_estimate`, `price_estimate_basis`, `estimate_is_weak`, `source_url_pdf`, `pdf_notes` |
| Housekeeping | `id`, `created_at`, `updated_at` (trigger `trg_models_touch`) |

The legacy columns date from the first load, which mixed crawled values with hand-saved PDF
sheets and regression estimates. Since the crawl-only load of 2026-10-11 they are empty; they
stay in the schema so the migrations remain re-runnable.

### `price_history`

One row per (model, crawl date). `model_key` references `models.model_key` with `ON UPDATE
CASCADE ON DELETE CASCADE`, and `(model_key, observed_at)` is unique, so a re-crawl on the same
day updates the row instead of adding one. `price_vnd` is null when the distributor lists the
model as "on request". Index `idx_ph_model_observed (model_key, observed_at DESC)` serves the
per-model price chart.

## Views

All views are created `WITH (security_invoker = true)`: they run with the permissions and
row-level security of the caller, not of the view owner.

| View | Built from | Condition | Rows (2026-11-02) | Used by |
|---|---|---|---|---|
| `v_models_clean` | `models` | `is_recommendable AND NOT needs_review` | 222 | notebook 00 |
| `v_models_analysis` | `v_models_clean` | `is_big_displacement` | 212 | notebooks 02–03, catalogue, bike page, comparison |
| `v_models_market` | `v_models_analysis` | `NOT is_superseded` | 180 | notebook 01, home page, market page, bike advisor |
| `v_models_priced` | `v_models_clean` | none; adds `price_effective_vnd`, `price_effective_kind` | 222 | nothing today |
| `v_segment_positioning` | `v_models_priced` | `price_effective_vnd IS NOT NULL`; adds the price percentile within the segment | 188 | nothing today |
| `v_price_changes` | `price_history` | `price_vnd IS NOT NULL`; adds the previous price and the difference | 3,618 (8 with a non-zero difference) | notebook 01 (RQ4), market page |

`v_models_clean` lists its columns explicitly, so a column added to `models` is invisible to the
views until it is appended to the end of that list; `v_models_analysis` and `v_models_market`
are `SELECT *` views whose column list is frozen at creation, so they are re-created in the same
migration (see `sql/08`, `sql/10` and `sql/11`). `v_models_priced` and `v_segment_positioning` were
written in migration 01 and never re-created: they expose only the 49 columns that existed then.
They are kept for completeness but nothing reads them; the frontend computes segment medians
from `v_models_market` itself.

## Constraints

| Constraint | Table | Rule |
|---|---|---|
| `models_pkey` | models | `PRIMARY KEY (id)` |
| `models_model_key_key` | models | `UNIQUE (model_key)` |
| `models_price_status_chk` | models | `price_status IN ('official_listed', 'on_request', 'undetermined')` |
| `models_price_consistency_chk` | models | `(price_status = 'official_listed') = (price_vnd IS NOT NULL)` |
| `models_price_range_chk` | models | `price_vnd` null or between 30,000,000 and 3,000,000,000 |
| `models_estimate_range_chk` | models | same range for `price_vnd_estimate` |
| `models_price_source_chk` | models | `price_vnd_source IN ('oem_vn', 'dealer_vn', 'oem_web_pdf', 'oem_foreign', 'static_fallback')` |
| `models_no_foreign_pdf_price_chk` | models | a foreign spec sheet can never supply the Vietnamese price |
| `models_match_status_chk` | models | `match_status IN ('crawl_only', 'matched', 'pdf_only')` |
| `models_segment_chk` | models | the 7 segments |
| `models_segment_main_chk` | models | the legacy 5 groups |
| `models_model_status_chk` | models | `continued` / `discontinued` |
| `models_price_tier_chk` | models | `entry` / `mid` / `premium` / `flagship` |
| `models_price_value_flag_chk` | models | `overpriced` / `fair` / `underpriced` |
| `models_equip_values_chk` | models | every `equip_*` column null or `yes` / `no` / `ns` |
| `models_equipment_source_chk` | models | `equipment_source` null or `register` |
| `price_history_pkey` | price_history | `PRIMARY KEY (id)` |
| `price_history_uk` | price_history | `UNIQUE (model_key, observed_at)` |
| `price_history_model_key_fkey` | price_history | `FOREIGN KEY (model_key) REFERENCES models (model_key) ON UPDATE CASCADE ON DELETE CASCADE` |
| `price_history_status_chk` | price_history | same three statuses as `models` |

`price_consistency_chk` is the rule behind "on request is not null": a listed price requires
the status `official_listed`, and that status requires a price. The two legacy price-estimate
columns are constrained but empty.

## Indexes

`models`: `brand`, `segment`, `category`, `(brand, segment)`, `displacement_cc`, partial
indexes on `price_vnd`, `price_tier`, `price_value_flag` (non-null rows) and `is_recommendable`
(true rows), and a trigram GIN index on `model_name` (`pg_trgm`, schema `extensions`) for text
search. `price_history`: `(model_key, observed_at DESC)`.

## Access

Row-level security is enabled on both tables with one `SELECT` policy for the `anon` and
`authenticated` roles. The website reads with the publishable key under that policy; the
loader and the generated data migrations write with the secret key, which bypasses it.

## Re-rendering `erd.png`

The PNG is produced from the Mermaid block above with mermaid-cli, using a locally installed
Chromium browser (Microsoft Edge on the development machine) instead of the one Puppeteer would
download:

```bash
# once, anywhere outside the repo
PUPPETEER_SKIP_DOWNLOAD=true npm install @mermaid-js/mermaid-cli
# puppeteer.json: {"executablePath": "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"}
npx mmdc -i docs/erd.md -o docs/erd.png -b white -s 2 -p puppeteer.json
```

mermaid-cli writes one file per diagram in a Markdown input (`erd-1.png`); rename it to
`erd.png`.
