-- =====================================================================
-- Migration 08: superseded models + the market population view
-- Written by hand (2026-10-11). Run BEFORE prepare_for_db.py + load_to_supabase.py.
-- Safe to re-run (idempotent).
--
-- A discontinued model that a newer model replaces (e.g. Yamaha MT-09 2023 -> MT-09 2026)
-- duplicates a bike still on sale, so it is left out of market statistics. Discontinued models
-- with no replacement stay in: they widen the data's coverage. The list lives in
-- scripts/prepare_for_db.py (SUPERSEDED_BY); the loader fills the two columns.
--
-- Populations:
--   v_models_analysis  all clean ≥200cc models (ML training, catalogue)       — unchanged
--   v_models_market    v_models_analysis minus superseded models (EDA, market page, AI advisor)
-- =====================================================================

-- 1. columns (values come from the loader)
alter table public.models add column if not exists is_superseded boolean not null default false;
alter table public.models add column if not exists superseded_by text;

-- 2. append to v_models_clean (explicit column list: new columns go at the END only)
create or replace view public.v_models_clean
with (security_invoker = true) as
select
  id, model_key, brand, model_name, model_name_raw, model_year,
  category, segment, category_source,
  displacement_cc, cylinders, horsepower_hp, torque_nm,
  weight_kg, weight_type, seat_height_mm, tank_liter,
  displacement_cc_source, cylinders_source, horsepower_hp_source,
  torque_nm_source, weight_kg_source, seat_height_mm_source, tank_liter_source,
  price_vnd, price_status, price_vnd_source, price_vnd_estimate,
  price_estimate_basis, estimate_is_weak, price_is_odd,
  power_to_weight, price_per_cc, price_band,
  spec_source, spec_source_market, spec_is_foreign,
  source_url_crawl, source_url_pdf, pdf_notes,
  match_status, is_recommendable, needs_review,
  flag_price, flag_torque, flag_range,
  scraped_at, created_at, updated_at,
  is_big_displacement,
  price_tier,
  price_predicted_vnd, price_residual_pct, price_value_flag,
  model_status, segment_main, price_vnd_url, backfilled_fields,
  is_superseded, superseded_by
from public.models
where is_recommendable and not needs_review;

-- 3. `select *` views expand their column list at creation time: re-create to pick up the new ones
create or replace view public.v_models_analysis
with (security_invoker = true) as
select *
from public.v_models_clean
where is_big_displacement;

-- 4. market population
create or replace view public.v_models_market
with (security_invoker = true) as
select *
from public.v_models_analysis
where not is_superseded;

grant select on public.v_models_market to anon, authenticated;
