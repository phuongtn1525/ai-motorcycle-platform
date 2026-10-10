-- =====================================================================
-- Migration 02: thêm cờ is_big_displacement + view phân tích EDA
-- Chạy qua MCP Supabase hoặc SQL Editor SAU khi 01_schema.sql đã chạy.
-- An toàn chạy lại nhiều lần (idempotent).
-- =====================================================================

-- 1. thêm cột (nếu đã có thì bỏ qua)
alter table public.models
  add column if not exists is_big_displacement boolean not null default true;

-- 2. cập nhật giá trị cho dữ liệu đã nạp: <200cc -> false
update public.models
set is_big_displacement = (displacement_cc >= 200)
where displacement_cc is not null;

-- 3. bổ sung cột mới vào v_models_clean
--    view này liệt kê cột tường minh nên cột mới không tự xuất hiện;
--    create or replace cho phép thêm cột vào CUỐI danh sách.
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
  is_big_displacement
from public.models
where is_recommendable and not needs_review;

-- 4. view tập phân tích EDA: sạch + phân khối lớn
--    (notebook query thẳng view này, khỏi lọc thủ công mỗi lần)
create or replace view public.v_models_analysis
with (security_invoker = true) as
select *
from public.v_models_clean
where is_big_displacement;
