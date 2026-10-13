-- =====================================================================
-- Migration 10: one official image per model (replaces the 3D viewer)
-- Written by hand (2026-10-13). Run BEFORE prepare_for_db.py + load_to_supabase.py.
-- Safe to re-run (idempotent). Adds columns only; no row is changed.
--
-- The scraper repo (crawl_images.py) reads each model's own official page (the one its specs
-- came from) and keeps the main product image:
--   image_url         the image, loaded by URL (no site blocks hotlinking, 2026-10-13)
--   image_source_url  the official page it was found on (brand VN site or official VN dealer)
-- Both are null when the page has no product image (13 discontinued models on 2026-10-13).
-- =====================================================================

-- 1. columns (values come from the loader)
alter table public.models add column if not exists image_url text;
alter table public.models add column if not exists image_source_url text;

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
  is_superseded, superseded_by,
  image_url, image_source_url
from public.models
where is_recommendable and not needs_review;

-- 3. `select *` views expand their column list at creation time: re-create to pick up the new ones
create or replace view public.v_models_analysis
with (security_invoker = true) as
select *
from public.v_models_clean
where is_big_displacement;

create or replace view public.v_models_market
with (security_invoker = true) as
select *
from public.v_models_analysis
where not is_superseded;
