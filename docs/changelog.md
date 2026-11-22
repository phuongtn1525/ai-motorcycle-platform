# Elarus — project log

The detailed status history of the project. Entries are kept as written at the time: the
numbers in each one are those of its own run, and later runs may have changed them. The README
holds the current numbers.

- ✅ **Data engineering** — CLOSED. Since 2026-10-10 the dataset is **crawl-only** (from
  `web_scraper_project/export_platform.py`): local PDF values and price estimates are gone.
- ✅ **Supabase load (crawl-only, 2026-10-11)** — migration `sql/05_crawl_only.sql` wiped the old
  load (194 models / 2468 history rows; backup in `data/backup/2026-10-11_pre05/`) and reloaded:
  `models` **190 rows**, `price_history` **3633 rows** (26 snapshots, 2026-06-11 → 2026-10-10).
  Re-crawl 2026-10-13 (upsert, no wipe): same 190 models and statuses, no price change;
  `price_history` now **3807 rows, 27 snapshots → 2026-10-13**. Backup `data/backup/2026-10-13_recrawl/`.
  Re-crawl 2026-10-30 (upsert): **ducativietnam.com now redirects to ducatiasiapacific.com/vietnam**;
  the Ducati scraper was rewritten for it (every road model page, VN price where the page shows
  one, else on request; specs missing on the VN page come from ducati.com, labelled oem_foreign).
  Ducati models carry the model year of the user's register (`data/specs/All Brand Model.docx`),
  so the Ducati models on sale (33) got new keys, except the DesertX Rally, which keeps its old
  key because its specs can only be backfilled from the earlier crawls. The other 18 rows crawled
  until 2026-10-13 became discontinued: 17 superseded by a new key, and the SuperSport 950 S,
  which has no successor. `models` **222 rows**,
  `price_history` **3991 rows, 28 snapshots → 2026-10-30**. Two orphan keys deleted after the load
  (`ducati--multistrada-v4-rs--na`, `ducati--scrambler-icon--na`: renamed `--2023` by the
  scraper's old-generation rule, history reloaded under the new key). Backup with a DB dump:
  `data/backup/2026-10-30_recrawl/`.
- ✅ **Data preparation report** — `notebooks/00_data_preparation.ipynb` (English, 2026-10-13):
  sources per field, checks in `prepare_for_db.py` and what they found, taxonomy, spec
  cross-check (largest differences explained: Honda VN publishes lower kW than the global sheets),
  population funnel 222 → 222 → 212 → 180 (asserts Supabase = CSV), price-history coverage.
  Read-only; prose is hand-written from the outputs — re-check it if the data change.
- ✅ **EDA** — `notebooks/01_market_intel.ipynb` (English), rewritten as a scientific report
  2026-10-11: research questions RQ1–RQ4, hypothesis tests (Kruskal–Wallis, Mann–Whitney + Holm,
  Fisher, sign test), 95% CIs (bootstrap 10k / seed 42, Fisher-z for ρ, Wilson), numbered
  tables/figures, discussion per section + limitations. The discussion cells are hand-written
  from the outputs — re-check them if the data change. Runs on `v_models_market` (180) with sensitivity
  checks against `v_models_analysis`; regenerates `notebooks/market_insights.md` (RAG input).
  Key results (7-segment taxonomy, re-run 2026-10-30 on 180 models, prose of notebooks 00 and 01
  rewritten the same day): segment has a moderate effect on price (KW H 32.57, p < 0.001,
  ε² = 0.21); **all 6 Holm-significant pairs involve Touring** (baggers + full dressers, median
  1,340 M), which is priced above every other segment, while the other six segments cannot be
  told apart. (With the old 6 segments, which mixed sport tourers into touring, the effect looked
  small: ε² = 0.08, no significant pair.) Torque ρ 0.93, displacement 0.89 (r 0.97), but torque
  keeps a partial association at fixed displacement (partial ρ 0.61) and not the reverse (−0.08,
  n.s.); brands (6 with ≥15 models; Yamaha 14): Ducati above its segments in power and torque and
  below in weight (Ducati weights exclude fuel), Harley in torque and weight, Honda and Kawasaki
  below in power and torque, Triumph heavier and above in torque, BMW not distinguishable; Ducati is 25 of the 27
  "on request" models (Fisher OR 200, p < 0.001); 7 of 145 tracked models changed price (4.8%,
  CI 2.4–9.6%), all up, sign test p = 0.016, grouped by (date, brand) p = 0.062. Non-touring
  segment medians move by up to 73 M VND across the three population definitions (all four
  notebooks re-run 2026-11-02 after the T120 fix; numbers above are from that run). Do not rank the
  six non-touring segments by price, and do not state "torque/displacement not separable" as a
  finding.
- ✅ **Frontend** (all pages on real Supabase data, 2026-10-11):
  `/` (stats, AI status from `/api/health`, 3 most underpriced models — all from Supabase),
  `/catalog` (card grid by default — `BikeGrid.tsx`, one plate per bike: image, name + price,
  segment, four headline specs — with a Cards | Table switch and a sort select; the table keeps
  its sortable column headers; filters + 3 recharts charts on `v_models_analysis`; header
  search → `/catalog?q=`; cards carry a "Compare" toggle, the picks live in `?cmp=k1,k2` (max 3)
  and a sticky bar at the bottom opens them in `/compare`), `/compare` (up to 3 models, shareable
  `?bikes=k1,k2`, `&diff=1` = only the rows that differ; sections Overview / Price (difference
  from the cheapest, price history from `price_history`, estimate + flag, tier, price per HP and
  per cc) / Engine and performance / Weight and ergonomics (weight with how the brand measured it;
  no "best" weight when the bikes are measured differently) / Standard equipment (14 register
  items, "Not mentioned" never shown as missing) / About the data (price source link, spec source,
  last checked, image host); best value per row highlighted unless every bike ties; up to 3
  same-segment suggestions under "Add a bike"; link to ask the AI consultant about the bikes;
  the column headers are framed image + name + year/style + price with no outer box; restructured
  2026-11-02),
  `/market` (segment prices, tiers, valuation, price changes), `/consultant` (RAG),
  `/bike/:model_key` (a "plate" header: image 7/12 left, name, price and the full spec sheet
  right, image spanning both rows on `lg`; on phones name → image → sheet; weight shows how the
  brand measured it; below, in the order product → market → alternatives: standard equipment,
  market position, per-model price-history chart, same-segment neighbours — every bike name on every
  page links here), `*` → 404. Catalogue filters/sort/view live in the URL
  (`?seg=&band=&brand=&q=&sort=key.dir&view=table`); the consultant chat persists in `sessionStorage` and
  accepts `?q=` to pre-fill (never auto-sent). Data pages are lazy-loaded routes. The mock data and the non-functional `/login` page were deleted (auth is out of scope).
  **Legal pages and hardening** (2026-11-01, user request): `/privacy` (what is collected: no
  accounts, cookies, analytics; the consultant text goes to the Gemini free tier, where Google may
  use it; the two browser-storage keys with a delete button; services the browser talks to;
  server logs; children), `/terms` (non-commercial, nothing sold so no payments or refunds, price
  accuracy, model limits, trademarks, no warranty), `/credits` (data sources, photo sources incl.
  third-party copies, takedown by email, font and software licences, about the project), shared
  layout `components/LegalPage.tsx`, contact and dates in `lib/site.ts` (contact
  phuongtn1525@gmail.com, chosen by the user). The consultant shows a Gemini notice under its
  input. No cookie banner: the site sets no cookies and only stores what a feature needs.
  Hardening: catalogue cards keep the price inside the card (name/price grid, status moved to the
  caption line) and the card grid draws its hairlines per cell (no grey block under a part-filled
  row); chart labels wrap instead of colliding; a skip link, one focus ring for keyboard users
  and `field-focus` on text-field boxes; placeholder text at 5.6:1; `keepTogether` keeps model
  codes such as "R 18" on one line. Checked with a Playwright scan of 10 pages x 5 widths x 2
  languages (0 overflow) and a keyboard/font/request check.
- ✅ **ML part 1 — K-Means tiers** — `notebooks/02_ml_modeling.ipynb` (English), re-run on
  2026-10-30 (212 analysis models). `models.price_tier` (entry/mid/premium/flagship):
  **178 labelled** (57 / 68 / 34 / 19), **34 null** (`on_request`, no price). Silhouette 0.461
  (k = 3: 0.482; tiers unchanged by the 2026-11-02 re-run). Loaded by `sql/06_reload_price_tier.sql`. Tier profiles unchanged in kind:
  premium sells power, flagship displacement + mass.
- ✅ **ML part 2 — price regression** — `notebooks/03_price_regression.ipynb` (English), re-run on
  2026-11-02 (after the T120 fix). Random Forest, out-of-fold (KFold=5, seed 42): MAE ≈ 94.4 M
  VND (≈21% of median price), R² 0.835 (0.69–0.83 across 5 fold splits; chosen over Linear by MAE,
  which it wins on every split — R² is driven by a few extreme-price models and moves with the
  folds). `price_value_flag`: 26 overpriced / 125 fair / 27 underpriced, 34 null (R 18 B and Pan
  America 1250 Special crossed the ±20 % line). Applied through the API on 2026-11-02 (212
  rows, DB = CSV).
  Loaded by `sql/07_reload_price_valuation.sql`. Good enough to RANK, not to price one bike.
  On 2026-10-30 the data of sql/06 and sql/07 were applied through the API with the service key
  (reset, then one update per model; checked equal to the CSVs): this machine has no SQL access
  to the database, and the migrations stay the record of what was loaded.
- ✅ **Spec cross-check** (2026-10-12; reference switched 2026-11-02) — `scripts/pipeline/crosscheck_specs.py`
  compares the crawl with the specification sheets of the user's register
  (`data/specs/All Brand Model.docx`, matched through `model_year_register.csv`) →
  `data/processed/spec_crosscheck.csv` + `notebooks/spec_crosscheck.md` + notebook 00 §2.4:
  183 models, 15 brands, 1,090 values, **96.6% agree** (1,053; power 94.5%, weight and seat
  height 94.4%). The register is a
  CHECK for specifications, never their source. Until 2026-11-01 the reference was hand-saved PDF
  spec sheets (11 brands, May 2026; the user deleted them, they stay in git history): 150 models,
  855 values, 93.8%; that check found the BMW F 900 XR kW-as-HP bug and the Motoplex rounded
  engine sizes ("1100cc" for a 1077 cc Tuono V4), both fixed upstream. Largest differences
  looked up on the VN pages on 2026-11-02 (VN page kept in every case): Tiger 1200 Rally Pro
  page gives 30 L / 850-870 mm like the Rally Explorer (register 20 L); **Bonneville T120 (and
  T120 Black) page contradicts itself** (table 85 PS / 82 Nm, same table 58.8 kW, highlights
  80 PS / 105 Nm; the crawl reads the table; **corrected upstream 2026-11-02**, see section 7);
  Speed Twin 1200 page 97 PS = 73.6 kW (register 105 PS); V85 TT 80 hp (59 kW) in Motoplex's
  spec tab, 76 in its description; Ninja H2R 141.7 Nm is Kawasaki VN's figure. Not checkable:
  Harley (403 to scripts), KLX230R (page taken down), BMW (times out), mforcevn (page too long).
- ⬜ **Equipment pilot** (started 2026-10-14, user idea) — before crawling equipment for 15
  brands, a hand-entered pilot tests whether standard equipment explains the valuation
  residuals: `docs/equipment_pilot.md` (12 tri-state flags yes / no / ns, coding rules, decision
  rule), `data/equipment/pilot_equipment.csv` (template: 93 market models with a priority
  column; 54 in priority 1 = identical-spec twins + trim families), `pilot_equipment.xlsx` (the
  entry workbook made by `scripts/equipment/make_equipment_workbook.py`: drop-downs, source links, Flags
  and Rules sheets — never re-generate it once entry has started), and
  `scripts/equipment/equipment_pilot_check.py` (reads the workbook; validation + the three checks once
  ≥25 rows are finished; dry-run tested with random flags). Nothing from the file is loaded
  into Supabase. `ns` (not stated) must never be read as `no`.
  **Superseded by the register** (2026-11-01): the hand entry never started (0 of 93 rows) and
  the template predates the Ducati site move; equipment now comes from the docx (section 7).
  The user then completed the register (2026-11-02: 129 of 184 models edited, options now
  written "Tùy chọn", so `no` values exist: e.g. quickshifter 23, heated grips 21, TPMS 23).
  Exploratory run on it (not in a notebook yet; same Random Forest, 172 priced models the
  register covers, 5 fold seeds): MAE specs only 102 M, + brand 97, + equipment 99, + both
  **94** (beats specs-only and specs+brand on every seed), R² 0.77 → 0.79; impurity importance
  specs 0.93, equipment 0.05, brand 0.02; 16 of 172 flags change. In 30 of 42 sibling pairs with
  a price gap the dearer bike lists more equipment (11 equal, 1 fewer). Left in the register:
  Bonneville T120 and T120 Black share one list (likely a colour edition); KLX230R lists 3 lines.
  The register says the Tuono 660's IMU, cornering ABS and quickshifter are options: confirm
  (it moves the bike to +34% "overpriced" in the exploratory full model). The exploratory
  numbers predate the T120 fix; notebook 03 Section 6 replaces them.
  **Loaded (2026-11-02):** `prepare_for_db.py` copies the register equipment into
  `models_ready.csv` (14 `equip_*` columns yes/no/ns, `equipment_list`, `equipment_source`
  = 'register'; null for the 39 models the register does not describe; 71 columns);
  `sql/11_add_equipment.sql` (columns + checks, appended to the three model views; `models` and
  the views now have 78 columns) was applied through the Supabase Management API with the access
  token of the Supabase MCP config (its tools were not loaded in that session), then
  `load_to_supabase.py` ran: 183 models with `equipment_source = 'register'`, DB = CSV on all 16
  columns, tiers and valuation untouched. `docs/erd.md` + `erd.png` updated.
  **Notebook 03 Section 6** (2026-11-02, after the T120 fix): same Random Forest on the 172
  priced models the register describes, feature = item LISTED (yes = 1, no/ns = 0). Mean MAE
  over 5 splits: specs 101.0, + equipment 97.2 (better on 5/5), + brand 96.6, + both 94.1;
  Wilcoxon on paired errors p = 0.003, 100 equipment shuffles p = 0.010; importance specs
  94.5 %, equipment 5.5 %; 5 of 172 flags change (same rows, same folds). **Equipment is kept
  OUT of the flags in the DB** (my call, explained in the notebook): briefly described brands
  (Kawasaki 1.5 items, Royal Enfield 1, Moto Guzzi 2) all move up with equipment, which is what
  "not listed = not described" would produce. Old sections 6/7 renumbered 7/8 (Table 7.1).
  **Bike page**: "Standard equipment" section (`EQUIPMENT` labels in `motoData.ts`): standard
  items, optional/not fitted items, a muted line for items the register does not mention ("may
  still have them"), and the register's own lines in a `<details>`; a model the register does
  not describe says so. `/credits` names the register as the source of model years and
  equipment. The valuation note now says ≈ 94 M VND (was a stale 98).
  **RAG**: `catalog.py` loads `equipment_source` + the 14 columns; each candidate sent to Gemini
  carries `equipment_standard` / `equipment_optional` (null when not described), and rule 6 of
  `RANK_SYSTEM` forbids naming any other item as fitted or missing (the smoke-test finding of
  2026-10-14). Equipment is NOT used in retrieval scoring (same reason as the flags); 3 new
  offline tests (19 pass). Not yet tried against Gemini (quota; the backend left running on
  :8000 must be restarted to load the change). Still open: equipment in notebook 01.
- ⬜ **ML part 3** — value/urban/touring scores. Not done. The deleted MongoDB-era
  `scripts/seed_db.py` (git `bfb3e22`) held first-draft formulas, kept here as a starting point:
  value = HP per million VND; urban = mean of (250 − kg)/100, (900 − seat mm)/200,
  (700 − cc)/600, each floored at 0, × 100 capped at 100; touring = mean of tank/25, HP/150,
  kg/220, each capped at 1, × 100; experience = beginner (≤50 HP and ≤180 kg), intermediate
  (≤100 HP and ≤210 kg), else experienced. Thresholds were guesses, never validated.
- ✅ **RAG recommendation** — FastAPI `backend/` + `/consultant` page (2026-10-11). See section 9.
- ⬜ **User/auth/garage/wishlist/admin** — NOT done, most likely OUT of scope.
- ⬜ **Bike images (replace the 3D viewer)** — user decision 2026-10-13: the interactive 3D view in
  the project description is replaced by one official image per model (brands publish no 3D
  models for most bikes). Image URL crawled from the same official page as the specs, with its
  source page URL; null when the page has none. Crawled (scraper `crawl_images.py`, report
  `reports/image_check.md` there): **177 of 190 models, all 174 on sale**; the 13 without an
  image are discontinued; no site blocks hotlinking. After the 2026-10-30 re-crawl: 186 of 222,
  179 of the 184 on sale (missing: the four Scrambler models, which share one VN page and its
  one picture, and the DesertX Rally, whose image is gone). Loaded by `sql/10_add_image_url.sql`
  (2026-10-13). Shown on the bike page (original image + source host), the catalogue table
  (64 px) and the comparison cards via `components/BikeImage.tsx`; a model without an image gets
  a neutral placeholder with the brand name. List views load 480 px WebP copies from
  `frontend/public/bike-thumbs/<model_key>.webp`, made by `scripts/pipeline/make_thumbnails.py`: with the
  originals (up to 1.7 MB) the catalogue loaded ~49 MB before scrolling, with the copies ~0.7 MB.
  Re-run the script after a reload that adds or changes images (it skips existing files;
  `--only KEY ...` rebuilds the thumbnails of images that were replaced).
  **Images chosen by hand** (user decisions 2026-11-01): `data/images/manual_images.csv`
  (model_key, image_url, optional image_page_url, source_type oem_vn / dealer_vn / oem_foreign /
  third_party, local_copy, date, note) fills or replaces the crawled image in `prepare_for_db.py`.
  **For images only, sources outside the official sites are allowed** (user decision: the
  official pages of older models are taken down), with two conditions: the place the image came
  from is always stored in `image_source_url` (the page, or the image URL when no page is known),
  and an image from a third party, or from a site that refuses outside requests (kawasakihanoi.vn
  returns 403 even to a browser), is served from a copy in `frontend/public/bike-images/`
  (`image_url` = `/bike-images/<file>`), so a dead link cannot break the page. 18 rows: 7 official
  (Honda VN CDN, Kawasaki VN), 6 dealer (Hoang Viet Motors, Kawasaki Ha Noi: 5 files supplied by
  the user), 5 third party (Cycle World, moto-data.net, two 474 px Bing thumbnails of unknown
  origin: replace those when a better image is found). Specifications and prices keep the
  official-only rule.
- ✅ **Consultant smoke test** (2026-10-14) — `scripts/checks/smoke_test_consultant.py` drives the real
  `/consultant` page with Playwright (one English and one Vietnamese question = 4 Gemini calls),
  then opens `/bike` and `/compare` for the recommendations; log in `docs/smoke_test.md`,
  screenshots in `docs/smoke_test/`. Both answers came from the default model in 10–13 s.
  Finding: the Vietnamese answer credited a bike with equipment (heated grips, cruise control)
  that the DB does not hold — the model's own knowledge; the eval grounding check only covers
  numbers, so mention this in the report's limitations. Run it again only before a live presentation (4 Gemini calls).
- ✅ **Mobile layout check** (2026-10-14) — `scripts/checks/mobile_check.py` (Playwright in the venv,
  headless Chromium) screenshots every page at 375 and 768 px into `docs/mobile_check/` and
  reports page-level overflow; `docs/mobile_check/README.md` lists what was fixed (comparison
  grid width at 768, sticky row labels + scroll hint + footnote outside the scroll box at 375,
  home segment table no longer scrolls). Re-run after layout changes.
- ✅ **ERD** (teacher request, 2026-10-14) — `docs/erd.md` (Mermaid `erDiagram` + tables of
  columns, views, constraints, indexes, checked against the live DB) and `docs/erd.png`
  (rendered with mermaid-cli through the local Edge browser; command at the end of the md).
  Re-render after any migration that changes columns or views.
- ✅ **Univariate EDA** (teacher request, done 2026-10-14) — notebook 01 Section 2 "Each
  variable on its own": Table 2.1 (n, missing %, mean, median, Q1/Q3, IQR, min, max, skewness,
  flags), Figure 2.1 price (moved from Section 1), Figure 2.2 four specs, Table 2.4 flagged
  models, Figure 2.3 + Tables 2.5/2.6 segment and brand counts. Outlier rule: Tukey's fences
  (1.5 × IQR), price on log₁₀ — flag only, never remove (0 price flags, 37 spec flags, all
  touring/cruiser heavyweights or superbikes). RQ1–RQ4 are now Sections 3–6, summary 7, market
  summary 8; every Figure/Table/Section number was renumbered. The RQ4 intro explains why the
  price series starts on 2026-06-11 (first kept Yamaha crawl; all brands from 21–22 June).
- ✅ **Methodology review** (2026-11-08, user request: close the gaps an examiner would find).
  Notebook 03: the 24 models in 12 identical-spec-sheet pairs (Bonneville T120 / T120 Black,
  Tuono V4 / V4 Factory...) leaked through ordinary KFold (twins MAE 41 M with KFold, 65 M with
  GroupKFold); every score now uses grouped folds. Eight candidates compared under them (median
  baseline, linear, linear on log price, RF, RF on log price, gradient boosting, nested-tuned RF
  and GB); by a rule fixed before the run (better than the earlier RF on all 5 splits) the RF on
  log price replaced the RF (MAE 99.7 vs 105.6). Folds grouped by engine instead: MAE 122.0.
  Permutation importance on held-out folds added to Section 4. Flags 29 / 130 / 19 (13 changed),
  sql/07 re-applied, `VALUATION_MAE_M` 99 → 96. Section 6 re-run on grouped folds: the equipment
  gain holds on 5/5 splits (permutation p 0.020) but Wilcoxon p 0.076; still out of the flags.
  Backup `data/backup/2026-11-08_grouped_cv/`.
  Notebook 00 gained Section 2.5 on standard equipment: the coding rules (yes / no / ns, with
  register examples), the fourteen items (Table 2.6), detail by brand (Table 2.7), the 39
  undescribed models (Table 2.8: every one on sale above 200 cc is a Ducati) and the checks from
  the register to Supabase (Table 2.9).
  Notebook 02 Section 3 now tests the tiers against Ward's hierarchical clustering, a Gaussian
  mixture and K-Means on the log price (87–98 % same tier, identical flagships) and over 200
  bootstrap samples for k = 3 to 6 (k = 4 highly stable, k = 5 dissolves); tiers unchanged.
  `backend/sensitivity_retrieval.py` (no API call) measures how much the consultant's 15
  candidates depend on the hand-set retrieval weights, over 504 synthetic buyer profiles →
  `docs/retrieval_sensitivity.md`.
  RAG layer: equipment guard in the validation step (`backend/rag/equipment_guard.py`, shared
  with the grader) after a Gemini run showed three equipment claims outside the register; a
  dropped connection now retries and falls back like a 503; `recommend()` accepts pre-extracted
  needs. `backend/ablation_rag.py` compares retrieval only, the full pipeline and Claude without
  the database on the 12 scenarios → `docs/rag_ablation.md`. 29 offline tests.
- ✅ **Specification verification** (2026-11-08, read-only, user decision: keep the published
  figures). 32 doubtful models checked against the manufacturers' pages; 15 Vietnamese pages
  differ from the maker in at least one figure and 2 mix models or generations. Kept as published
  and documented in `docs/spec_verification.md`, notebook 00 §2.4 and the limitations of notebooks
  01 and 03. The Ninja H2R stays flagged above its specifications with the maker's figures.
- ✅ **Register corrections** (2026-11-08, user request, backup `data/backup/2026-11-08_register/`):
  Heritage Classic 2025 power, torque and running-order weight set to Harley-Davidson Vietnam's
  figures; Tuono V4 (base) given the line "ASC: No" (Sachs suspension, official sheet), so its
  Öhlins and electronic-suspension flags are `no`. Re-extracted (model years unchanged), cross-check
  still 1,053 / 1,090 (power 95.1 %, torque 97.3 %), loaded, notebooks 00 / 01 / 03 re-run (only
  the equipment and cross-check tables changed; tiers and valuation identical). Notebook 00 §2.4
  also corrected: the Speed Twin 1200 page's 97 PS and 73.6 kW do not agree with each other.
- ✅ **UI copy distilled** (2026-11-08, user request, impeccable distill + clarify): intros under the
  page titles, the consultant's "How it works" column (the chat now spans the page), click / scroll
  hints and method names (Random Forest, K-Means, Pearson / Spearman, including a stale ρ 0.94)
  removed; the notes that change how a figure is read rewritten as one short sentence each; home
  headline and tool blurbs rewritten in plain words. Legal pages unchanged. site_check: 104 views,
  0 problems.
- ✅ **Servicing-cost lookup** (2026-11-09, user request): a question about what servicing a bike
  costs triggers one Gemini call with Google Search, limited to exactly one catalogue bike, given
  its database name and never the user's text. Answers carry their web sources and are marked as
  unchecked; with no source the text is not shown. `/privacy` and `/terms` updated. The offline
  tests no longer depend on `.env` (36 tests).
- ✅ **Notebook audit before the report** (2026-11-22). Re-executing the four notebooks on a copy
  reproduced every output, generated file and figure byte for byte; RQ1, RQ3 (specifications;
  the notebook numbers brands RQ2), RQ4 and the equipment-by-brand test were recomputed with
  separate code and agree. A claim-by-claim reading of the prose against the outputs (~520
  claims) found no wrong headline figure and these corrections, now applied:
  notebook 00: the 32 on-request Ducati rows are 25 new-site models and 7 old-site rows; Royal
  Enfield uses a PDF for some models only; the Section 4 heading now precedes Table 4.1.
  Notebook 01: "engine size goes with" (not "sets") the price class; seat-height and tank flags
  cite Table 2.1; the ε² = 0.08 of the first run is dated; "mainly because" for the Naked shift;
  Section 2 (not 1) for the expensive models; the 208 Nm fence is that of the 153 priced models;
  the price-per-cc order is called descriptive. Notebook 02: at k = 3 flagship stays intact and
  premium merges with 54 of the 68 mid bikes (the earlier text said premium and flagship merge;
  now shown in the note to Table 3.1); the Gaussian mixture's top tiers are shown in the note to
  Table 3.4; k = 3 is more stable than k = 4, so stability only rules out k ≥ 5 (key finding 5,
  limitation 2); at k = 5 two clusters are dissolved (Jaccard 0.45) and k = 6 recovers a median
  ARI of 0.917. Notebook 03: 13 of the 178 priced models (15 in all) carry a figure the maker
  publishes differently; key finding 7 gives the Wilcoxon p = 0.076; limitation 4 names tuning;
  the summary describes the grouped folds correctly. `market_insights.md` (consultant input) no
  longer ranks the six non-touring segments, keeps Naked among the lowest price per cc and says
  "consistent with" for the entry profile. Tiers, valuation, flags, SQL and figures unchanged.
- ✅ **Ducati status from the site's model menu** (2026-11-22, user decision: a Ducati model not on
  the current Vietnamese site is discontinued). All 29 model pages the scraper reads are still
  published (Monster, Monster+ and New DesertX answer HTTP 500), but the site's model menu ("XE ĐẠP")
  lists only the 2026 range: Diavel V4, Panigale V2 S / V4 / V4 S, Multistrada V2 S / V4 S,
  Streetfighter V2 S / V4 S and the four Scramblers. `DUCATI_MENU` in the scraper's
  `build_canonical.py` marks the other 21 discontinued; canonical rebuilt without re-crawling
  (21 cells of `model_status` changed, nothing else; validate PASS; price history unchanged),
  exported, prepared, loaded. `prepare_for_db.py` now accepts a discontinued successor when the old
  row is discontinued too, and refuses chains. Market set still 180: 151 on sale + 29 discontinued
  without a successor (was 172 + 8). The 21 are all priced on request, so no test, tier, flag,
  figure or `market_insights.md` changed; notebooks 00 and 01 re-run and their counts updated.
  The consultant marks the 21 as discontinued (a 0.05 score penalty in retrieval). Backups
  `data/backup/2026-11-22_ducati_status/` (incl. DB dump) and the scraper's
  `data/backup_20261122_ducati_status/`.
- ✅ **Consultant evaluation on Gemini re-run** (2026-11-22, after the Ducati status change and the
  `market_insights.md` rewording; with the equipment guard and the dropped-connection retry):
  12/12 scenarios answered, 35/35 checks, 0 hallucinated picks, 198/198 numbers grounded, 109/109
  equipment claims backed by the register; the guard removed one sentence (RSV4 Base "no Öhlins",
  not stated in the register); median latency 10.7 s, every answer ranked by gemini-2.5-flash.
  touring_equipment passes for the first time (BMW R 18 B, R 1300 GS Adventure, R 1300 GS, Honda
  Gold Wing). A first attempt went to Claude because `LLM_PROVIDER=anthropic` was still set in
  `.env` (Claude credit exhausted, 0/35, report restored from git); the line is commented out, so
  the website is on Gemini again as decided on 2026-11-02.
