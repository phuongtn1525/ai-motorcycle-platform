-- =====================================================================
-- Migration 11: standard equipment from the user's register
-- Written by hand (2026-11-02). Run BEFORE load_to_supabase.py loads the equipment columns.
-- Safe to re-run (idempotent). Adds columns only; no row is changed.
--
-- Source: data/specs/All Brand Model.docx (the user's register; user decisions 2026-11-01),
-- read by scripts/pipeline/extract_equipment.py into data/specs/equipment_register.csv and
-- copied into models_ready.csv by prepare_for_db.py. The register is the source of EQUIPMENT
-- only, never of specifications.
--   equip_<item>      'yes' = the register lists it as standard
--                     'no'  = listed as optional ("Tùy chọn") or answered "No"
--                     'ns'  = not stated; never read as 'no' (brands are described in very
--                             different detail)
--                     null  = the register does not describe the model (39 models on 2026-11-02)
--   equipment_list    the register's equipment lines, " | "-joined (shown and used by the
--                     AI consultant as grounded facts)
--   equipment_source  'register' when the columns above come from the register, else null
-- =====================================================================

-- 1. columns (values come from the loader)
alter table public.models add column if not exists equip_riding_modes text;
alter table public.models add column if not exists equip_traction_control text;
alter table public.models add column if not exists equip_cornering_abs text;
alter table public.models add column if not exists equip_quickshifter text;
alter table public.models add column if not exists equip_cruise_control text;
alter table public.models add column if not exists equip_tft_display text;
alter table public.models add column if not exists equip_connectivity text;
alter table public.models add column if not exists equip_electronic_suspension text;
alter table public.models add column if not exists equip_heated_grips text;
alter table public.models add column if not exists equip_keyless text;
alter table public.models add column if not exists equip_tpms text;
alter table public.models add column if not exists equip_luggage_included text;
alter table public.models add column if not exists equip_brembo text;
alter table public.models add column if not exists equip_ohlins_suspension text;
alter table public.models add column if not exists equipment_list text;
alter table public.models add column if not exists equipment_source text;

-- 2. checks (the new columns are empty, so no existing row can violate them)
alter table public.models drop constraint if exists models_equip_values_chk;
alter table public.models add constraint models_equip_values_chk check (
  coalesce(equip_riding_modes, 'ns') in ('yes', 'no', 'ns')
  and coalesce(equip_traction_control, 'ns') in ('yes', 'no', 'ns')
  and coalesce(equip_cornering_abs, 'ns') in ('yes', 'no', 'ns')
  and coalesce(equip_quickshifter, 'ns') in ('yes', 'no', 'ns')
  and coalesce(equip_cruise_control, 'ns') in ('yes', 'no', 'ns')
  and coalesce(equip_tft_display, 'ns') in ('yes', 'no', 'ns')
  and coalesce(equip_connectivity, 'ns') in ('yes', 'no', 'ns')
  and coalesce(equip_electronic_suspension, 'ns') in ('yes', 'no', 'ns')
  and coalesce(equip_heated_grips, 'ns') in ('yes', 'no', 'ns')
  and coalesce(equip_keyless, 'ns') in ('yes', 'no', 'ns')
  and coalesce(equip_tpms, 'ns') in ('yes', 'no', 'ns')
  and coalesce(equip_luggage_included, 'ns') in ('yes', 'no', 'ns')
  and coalesce(equip_brembo, 'ns') in ('yes', 'no', 'ns')
  and coalesce(equip_ohlins_suspension, 'ns') in ('yes', 'no', 'ns')
);
alter table public.models drop constraint if exists models_equipment_source_chk;
alter table public.models add constraint models_equipment_source_chk
  check (equipment_source is null or equipment_source = 'register');

-- 3. append to v_models_clean (explicit column list: new columns go at the END only)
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
  image_url, image_source_url,
  equip_riding_modes, equip_traction_control, equip_cornering_abs, equip_quickshifter,
  equip_cruise_control, equip_tft_display, equip_connectivity, equip_electronic_suspension,
  equip_heated_grips, equip_keyless, equip_tpms, equip_luggage_included,
  equip_brembo, equip_ohlins_suspension, equipment_list, equipment_source
from public.models
where is_recommendable and not needs_review;

-- 4. `select *` views expand their column list at creation time: re-create to pick up the new ones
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
