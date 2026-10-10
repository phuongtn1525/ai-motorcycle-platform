-- =====================================================================
-- Migration 03: thêm cột price_tier (tầng giá–hiệu năng từ K-Means)
-- Sinh tự động bởi notebooks/02_ml_modeling.ipynb — ĐỪNG sửa tay.
-- Nguồn: KMeans(k=4, random_state=42) trên 5 feature đã chuẩn hoá,
--        nhãn gán theo giá trung vị tăng dần (ổn định qua mọi seed).
-- An toàn chạy lại nhiều lần (idempotent).
-- =====================================================================

-- 1. thêm cột (xe thiếu feature sẽ để NULL, không ép nhãn)
alter table public.models
  add column if not exists price_tier text;

-- 2. ràng buộc giá trị hợp lệ
alter table public.models
  drop constraint if exists models_price_tier_chk;
alter table public.models
  add constraint models_price_tier_chk check (
    price_tier is null or price_tier in ('entry','mid','premium','flagship'));

-- 3. reset rồi nạp lại — để chạy lại sau khi cluster đổi không còn nhãn cũ sót
update public.models set price_tier = null;

update public.models m
set price_tier = v.tier
from (values
  ('aprilia--aprilia-rs660--na','mid'),
  ('aprilia--aprilia-rsv4-base--na','premium'),
  ('aprilia--aprilia-rsv4-factory--na','premium'),
  ('aprilia--aprilia-tuareg-660--na','mid'),
  ('aprilia--aprilia-tuono-660--na','mid'),
  ('aprilia--aprilia-tuono-v4--na','premium'),
  ('aprilia--aprilia-tuono-v4-factory--na','premium'),
  ('benda--benda-chinchilla-500--na','entry'),
  ('benda--benda-napoleon-500--na','entry'),
  ('bmw--f-900-r--na','mid'),
  ('bmw--m-1000-r--na','premium'),
  ('bmw--r-1250-rt--na','premium'),
  ('bmw--r-1300-gs--na','premium'),
  ('bmw--r-1300-gs-adventure--na','premium'),
  ('bmw--r-18--na','flagship'),
  ('bmw--r-18-b--na','flagship'),
  ('bmw--r-18-classic--na','flagship'),
  ('bmw--r-18-transcontinental--na','flagship'),
  ('bmw--r-ninet-scrambler--na','mid'),
  ('bmw--s-1000-r--2022','premium'),
  ('bmw--s-1000-r--2025','premium'),
  ('bmw--s-1000-rr--na','premium'),
  ('brixton--brixton-cromwell-1200x--na','mid'),
  ('brixton--brixton-storr-500--na','entry'),
  ('cfmoto--cfmoto-450mt--2025','entry'),
  ('cfmoto--cfmoto-450sr--2025','entry'),
  ('ducati--hypermotard-950--2024','mid'),
  ('ducati--hypermotard-950-rve--2024','mid'),
  ('ducati--monster-937--na','mid'),
  ('ducati--multistrada-v4-s--na','premium'),
  ('ducati--new-supersport-950-s--na','mid'),
  ('ducati--panigale-v4-s--na','premium'),
  ('ducati--streetfighter-v4-s--na','premium'),
  ('harley-davidson--breakout--na','flagship'),
  ('harley-davidson--cvo-road-glide--na','flagship'),
  ('harley-davidson--cvo-road-glide-st--na','flagship'),
  ('harley-davidson--cvo-street-glide--na','flagship'),
  ('harley-davidson--fat-boy--na','flagship'),
  ('harley-davidson--heritage-classic--na','flagship'),
  ('harley-davidson--low-rider-s--na','flagship'),
  ('harley-davidson--low-rider-st--na','flagship'),
  ('harley-davidson--nightster-special--na','mid'),
  ('harley-davidson--pan-america-1250-special--na','premium'),
  ('harley-davidson--pan-america-1250-st--na','premium'),
  ('harley-davidson--road-glide--na','flagship'),
  ('harley-davidson--road-king-special--na','flagship'),
  ('harley-davidson--sportster-s--na','mid'),
  ('harley-davidson--street-bob--na','flagship'),
  ('harley-davidson--street-glide--na','flagship'),
  ('honda--africa-twin-ban-adventure-sports--2026','mid'),
  ('honda--africa-twin-ban-tieu-chuan--2026','mid'),
  ('honda--cb1000-hornet--na','mid'),
  ('honda--cb350-h-ness--na','entry'),
  ('honda--cb500-hornet--na','entry'),
  ('honda--cb650r--2024','entry'),
  ('honda--cbr1000rr-r-fireblade-sp--2024','premium'),
  ('honda--cbr500r--2024','entry'),
  ('honda--cbr650r--2024','entry'),
  ('honda--cl500--na','entry'),
  ('honda--gold-wing--2025','flagship'),
  ('honda--nx500--na','entry'),
  ('honda--rebel-1100--2025','mid'),
  ('honda--rebel-500--2025','entry'),
  ('honda--transalp--2025','mid'),
  ('kawasaki--eliminator-500--na','entry'),
  ('kawasaki--kle500--na','entry'),
  ('kawasaki--kle500-se--na','entry'),
  ('kawasaki--klx230r--na','entry'),
  ('kawasaki--klx230s--na','entry'),
  ('kawasaki--klx230sm--na','entry'),
  ('kawasaki--meguro-s1--na','entry'),
  ('kawasaki--ninja-500--na','entry'),
  ('kawasaki--ninja-650--na','entry'),
  ('kawasaki--ninja-h2-carbon--na','premium'),
  ('kawasaki--ninja-h2r--na','premium'),
  ('kawasaki--ninja-zx-10r--na','premium'),
  ('kawasaki--ninja-zx-4rr--na','entry'),
  ('kawasaki--ninja-zx-6r--na','mid'),
  ('kawasaki--versys-650--na','entry'),
  ('kawasaki--vulcan-s--na','entry'),
  ('kawasaki--vulcan-s-abs--na','entry'),
  ('kawasaki--w230--na','entry'),
  ('kawasaki--w800--na','entry'),
  ('kawasaki--z-h2-se--na','premium'),
  ('kawasaki--z1100-se--na','mid'),
  ('kawasaki--z500--na','entry'),
  ('kawasaki--z650--na','entry'),
  ('kawasaki--z650rs--na','entry'),
  ('kawasaki--z900--na','mid'),
  ('moto-guzzi--moto-guzzi-v100--na','mid'),
  ('moto-guzzi--moto-guzzi-v7-special--na','mid'),
  ('moto-guzzi--moto-guzzi-v7-stone--na','mid'),
  ('moto-guzzi--moto-guzzi-v85-tt--na','mid'),
  ('moto-guzzi--moto-guzzi-v9-bobber--na','mid'),
  ('qj-motor--qjmotor-srv-600--na','entry'),
  ('qj-motor--qjmotor-srv400--na','entry'),
  ('royal-enfield--classic-350--2024','entry'),
  ('royal-enfield--guerrilla-450--na','entry'),
  ('royal-enfield--hunter-350--2025','entry'),
  ('royal-enfield--new-himalayan-450--na','entry'),
  ('royal-enfield--super-meteor-650--na','entry'),
  ('triumph--bonneville-bobber--na','mid'),
  ('triumph--bonneville-speedmaster--na','mid'),
  ('triumph--bonneville-t100--na','mid'),
  ('triumph--bonneville-t120--na','mid'),
  ('triumph--bonneville-t120-black--na','mid'),
  ('triumph--daytona-660--na','mid'),
  ('triumph--rocket-3-gt--na','flagship'),
  ('triumph--rocket-3-r--na','flagship'),
  ('triumph--scrambler-1200-x--na','mid'),
  ('triumph--scrambler-1200-xe--na','mid'),
  ('triumph--scrambler-400-x--na','entry'),
  ('triumph--scrambler-900--na','mid'),
  ('triumph--speed-400--na','entry'),
  ('triumph--speed-triple-1200-rs--na','premium'),
  ('triumph--speed-twin-1200--na','mid'),
  ('triumph--speed-twin-1200-rs--na','mid'),
  ('triumph--speed-twin-900--na','mid'),
  ('triumph--street-triple-765-r--na','mid'),
  ('triumph--street-triple-765-rs--na','mid'),
  ('triumph--tiger-1200-gt-explorer--na','premium'),
  ('triumph--tiger-1200-gt-pro--na','premium'),
  ('triumph--tiger-1200-rally-explorer--na','premium'),
  ('triumph--tiger-1200-rally-pro--na','premium'),
  ('triumph--tiger-850-sport--na','mid'),
  ('triumph--tiger-900-gt--na','mid'),
  ('triumph--tiger-900-gt-pro--na','mid'),
  ('triumph--tiger-900-rally-pro--na','mid'),
  ('triumph--tiger-sport-660--na','entry'),
  ('triumph--tiger-sport-800--na','mid'),
  ('triumph--trident-660--na','entry'),
  ('voge--voge-ds900x--na','mid'),
  ('yamaha--mt-03--na','entry'),
  ('yamaha--mt-07--na','entry'),
  ('yamaha--mt-07-ban-tieu-chuan--2026','entry'),
  ('yamaha--mt-09--2026','mid'),
  ('yamaha--mt-09--na--c','mid'),
  ('yamaha--mt-09-sp--2026','mid'),
  ('yamaha--mt-09-sp--na--c','mid'),
  ('yamaha--mt-10--na','premium'),
  ('yamaha--mt-10-new-model--na','premium'),
  ('yamaha--mt-10-sp--na','premium'),
  ('yamaha--r3--2026','entry'),
  ('yamaha--r7--na','entry'),
  ('yamaha--tenere-700--na','entry'),
  ('yamaha--tracer-9--2021','mid'),
  ('yamaha--tracer-9--2026','mid'),
  ('yamaha--tracer-9-gt--2021','mid'),
  ('yamaha--tracer-9-gt--2026','mid'),
  ('yamaha--xsr700--na','entry'),
  ('yamaha--xsr900--na','mid'),
  ('yamaha--yzf-r9--na','mid')
) as v(model_key, tier)
where m.model_key = v.model_key;

-- 4. index cho truy vấn lọc theo tầng ở frontend
create index if not exists idx_models_price_tier
  on public.models (price_tier) where price_tier is not null;

-- 5. NỐI CỘT VÀO VIEW — BẮT BUỘC, đừng bỏ.
--    v_models_clean liệt kê cột tường minh nên cột mới KHÔNG tự xuất hiện;
--    thiếu bước này thì notebook/frontend query view sẽ báo "column does not exist".
--    create or replace view chỉ cho phép thêm cột vào CUỐI danh sách.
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
  price_tier
from public.models
where is_recommendable and not needs_review;

create or replace view public.v_models_analysis
with (security_invoker = true) as
select *
from public.v_models_clean
where is_big_displacement;
