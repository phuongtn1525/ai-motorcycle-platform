-- =====================================================================
-- Migration 04: định giá theo thông số + cờ đắt/hời
-- Sinh tự động bởi notebooks/03_price_regression.ipynb — ĐỪNG sửa tay.
-- Model: RandomForestRegressor(n_estimators=300, random_state=42)
--        trên 5 feature spec; dự báo lấy OUT-OF-FOLD (KFold=5, shuffle).
--        R2 out-of-fold ~= 0.830, MAE ~= 95 triệu.
-- Ngưỡng cờ: lệch > +20% -> overpriced, < -20% -> underpriced.
-- An toàn chạy lại nhiều lần (idempotent).
-- =====================================================================

-- 1. thêm cột (xe không train được để NULL)
alter table public.models add column if not exists price_predicted_vnd bigint;
alter table public.models add column if not exists price_residual_pct  numeric(7,2);
alter table public.models add column if not exists price_value_flag    text;

-- 2. ràng buộc giá trị hợp lệ
alter table public.models drop constraint if exists models_price_value_flag_chk;
alter table public.models add constraint models_price_value_flag_chk check (
  price_value_flag is null or price_value_flag in ('overpriced','fair','underpriced'));

-- 3. reset rồi nạp lại — tránh sót nhãn cũ khi model đổi
update public.models
set price_predicted_vnd = null, price_residual_pct = null, price_value_flag = null;

update public.models m
set price_predicted_vnd = v.pred,
    price_residual_pct  = v.resid,
    price_value_flag    = v.flag
from (values
  ('aprilia--aprilia-rs660--na',265549200,82.64,'overpriced'),
  ('aprilia--aprilia-rsv4-base--na',905879778,-15.55,'fair'),
  ('aprilia--aprilia-rsv4-factory--na',824174444,8.59,'fair'),
  ('aprilia--aprilia-tuareg-660--na',301378067,65.24,'overpriced'),
  ('aprilia--aprilia-tuono-660--na',264982867,79.26,'overpriced'),
  ('aprilia--aprilia-tuono-v4--na',756241000,-10.08,'fair'),
  ('aprilia--aprilia-tuono-v4-factory--na',705534333,6.3,'fair'),
  ('benda--benda-chinchilla-500--na',180007867,-1.12,'fair'),
  ('benda--benda-napoleon-500--na',178860400,-2.16,'fair'),
  ('bmw--f-900-r--na',415972633,10.34,'fair'),
  ('bmw--m-1000-r--na',730086889,73.81,'overpriced'),
  ('bmw--r-1250-rt--na',883539000,24.39,'overpriced'),
  ('bmw--r-1300-gs--na',908244556,-13.13,'fair'),
  ('bmw--r-1300-gs-adventure--na',889172000,-3.39,'fair'),
  ('bmw--r-18--na',953917667,-13.1,'fair'),
  ('bmw--r-18-b--na',1374645667,-17.14,'fair'),
  ('bmw--r-18-classic--na',1458012000,-34.23,'underpriced'),
  ('bmw--r-18-transcontinental--na',1202275667,11.37,'fair'),
  ('bmw--r-ninet-scrambler--na',742644000,-15.3,'fair'),
  ('bmw--s-1000-r--2022',773601633,-16.11,'fair'),
  ('bmw--s-1000-r--2025',734341889,6.08,'fair'),
  ('bmw--s-1000-rr--na',691045633,25.75,'overpriced'),
  ('brixton--brixton-cromwell-1200x--na',618535343,-53.44,'underpriced'),
  ('brixton--brixton-storr-500--na',188459833,-10.86,'fair'),
  ('cfmoto--cfmoto-450mt--2025',183689433,-10.17,'fair'),
  ('ducati--hypermotard-950--2024',450570833,2.09,'fair'),
  ('ducati--hypermotard-950-rve--2024',418211300,13.34,'fair'),
  ('ducati--monster-937--na',439432333,-0.1,'fair'),
  ('ducati--multistrada-v4-s--na',687274600,30.81,'overpriced'),
  ('ducati--new-supersport-950-s--na',417735744,28.79,'overpriced'),
  ('ducati--panigale-v4-s--na',820445000,15.18,'fair'),
  ('ducati--streetfighter-v4-s--na',951020000,-16.93,'fair'),
  ('harley-davidson--breakout--na',936358667,8.92,'fair'),
  ('harley-davidson--cvo-road-glide--na',1746302000,-23.27,'underpriced'),
  ('harley-davidson--cvo-road-glide-st--na',1843572000,19.87,'fair'),
  ('harley-davidson--cvo-street-glide--na',1725895667,56.43,'overpriced'),
  ('harley-davidson--fat-boy--na',950007000,1.04,'fair'),
  ('harley-davidson--heritage-classic--na',921878000,3.04,'fair'),
  ('harley-davidson--low-rider-s--na',884293000,-2.76,'fair'),
  ('harley-davidson--low-rider-st--na',874672667,0.6,'fair'),
  ('harley-davidson--nightster-special--na',431200800,48.4,'overpriced'),
  ('harley-davidson--pan-america-1250-special--na',690373444,23.11,'overpriced'),
  ('harley-davidson--pan-america-1250-st--na',713690522,2.27,'fair'),
  ('harley-davidson--road-glide--na',1500017333,-7.34,'fair'),
  ('harley-davidson--road-king-special--na',1080815000,23.97,'overpriced'),
  ('harley-davidson--sportster-s--na',758589078,-11.69,'fair'),
  ('harley-davidson--street-bob--na',964325333,-22.24,'underpriced'),
  ('harley-davidson--street-glide--na',1631005000,-17.85,'fair'),
  ('honda--africa-twin-ban-adventure-sports--2026',534101044,16.27,'fair'),
  ('honda--africa-twin-ban-tieu-chuan--2026',574535611,-5.84,'fair'),
  ('honda--cb1000-hornet--na',508080122,-33.1,'underpriced'),
  ('honda--cb350-h-ness--na',133523750,-2.65,'fair'),
  ('honda--cb500-hornet--na',188245867,-1.73,'fair'),
  ('honda--cb650r--2024',255693578,0.51,'fair'),
  ('honda--cbr1000rr-r-fireblade-sp--2024',729043667,44.16,'overpriced'),
  ('honda--cbr500r--2024',189167267,2.02,'fair'),
  ('honda--cbr650r--2024',256975633,3.12,'fair'),
  ('honda--cl500--na',177338167,2.06,'fair'),
  ('honda--gold-wing--2025',1458182000,-15.55,'fair'),
  ('honda--nx500--na',187879400,3.41,'fair'),
  ('honda--rebel-1100--2025',610116467,-34.44,'underpriced'),
  ('honda--rebel-500--2025',179008400,1.28,'fair'),
  ('honda--transalp--2025',427077967,-29.76,'underpriced'),
  ('kawasaki--eliminator-500--na',169597967,7.78,'fair'),
  ('kawasaki--kle500--na',180034367,-2.85,'fair'),
  ('kawasaki--kle500-se--na',174709900,5.83,'fair'),
  ('kawasaki--klx230r--na',142799033,4.13,'fair'),
  ('kawasaki--klx230s--na',142799033,5.74,'fair'),
  ('kawasaki--klx230sm--na',146454625,3.1,'fair'),
  ('kawasaki--meguro-s1--na',132906739,3.0,'fair'),
  ('kawasaki--ninja-500--na',174210267,-13.32,'fair'),
  ('kawasaki--ninja-650--na',232404567,-9.64,'fair'),
  ('kawasaki--ninja-h2-carbon--na',1245168667,10.23,'fair'),
  ('kawasaki--ninja-h2r--na',1186483222,58.03,'overpriced'),
  ('kawasaki--ninja-zx-10r--na',527096700,4.16,'fair'),
  ('kawasaki--ninja-zx-4rr--na',205226533,11.58,'fair'),
  ('kawasaki--ninja-zx-6r--na',334278600,-10.55,'fair'),
  ('kawasaki--versys-650--na',243860268,3.01,'fair'),
  ('kawasaki--vulcan-s--na',246671933,-2.3,'fair'),
  ('kawasaki--vulcan-s-abs--na',238822867,5.1,'fair'),
  ('kawasaki--w230--na',136483500,-7.02,'fair'),
  ('kawasaki--w800--na',239678233,47.03,'overpriced'),
  ('kawasaki--z-h2-se--na',1226856889,-35.66,'underpriced'),
  ('kawasaki--z1100-se--na',739580422,-44.7,'underpriced'),
  ('kawasaki--z500--na',167428933,1.89,'fair'),
  ('kawasaki--z650--na',230530244,-13.68,'fair'),
  ('kawasaki--z650rs--na',226044478,3.08,'fair'),
  ('kawasaki--z900--na',447210333,-33.14,'underpriced'),
  ('moto-guzzi--moto-guzzi-v100--na',457188000,17.02,'fair'),
  ('moto-guzzi--moto-guzzi-v7-special--na',388515200,4.24,'fair'),
  ('moto-guzzi--moto-guzzi-v7-stone--na',416966889,-7.67,'fair'),
  ('moto-guzzi--moto-guzzi-v85-tt--na',412346367,12.77,'fair'),
  ('moto-guzzi--moto-guzzi-v9-bobber--na',370466533,12.02,'fair'),
  ('qj-motor--qjmotor-srv-600--na',203463500,-9.07,'fair'),
  ('qj-motor--qjmotor-srv400--na',165985922,-18.67,'fair'),
  ('royal-enfield--classic-350--2024',121776511,5.93,'fair'),
  ('royal-enfield--guerrilla-450--na',186031300,-9.16,'fair'),
  ('royal-enfield--hunter-350--2025',132243972,-17.58,'fair'),
  ('royal-enfield--new-himalayan-450--na',177503100,6.48,'fair'),
  ('royal-enfield--super-meteor-650--na',198766200,10.18,'fair'),
  ('triumph--bonneville-bobber--na',599354367,12.94,'fair'),
  ('triumph--bonneville-speedmaster--na',629266833,7.57,'fair'),
  ('triumph--bonneville-t100--na',454121678,3.47,'fair'),
  ('triumph--bonneville-t120--na',559712967,7.72,'fair'),
  ('triumph--bonneville-t120-black--na',538800867,13.75,'fair'),
  ('triumph--daytona-660--na',326917467,-14.38,'fair'),
  ('triumph--rocket-3-gt--na',1139154667,-21.08,'underpriced'),
  ('triumph--rocket-3-r--na',1192695000,-27.14,'underpriced'),
  ('triumph--scrambler-1200-x--na',604322122,-8.67,'fair'),
  ('triumph--scrambler-1200-xe--na',547710956,13.18,'fair'),
  ('triumph--scrambler-400-x--na',172269561,21.84,'overpriced'),
  ('triumph--scrambler-900--na',444130667,3.55,'fair'),
  ('triumph--speed-400--na',184602944,2.87,'fair'),
  ('triumph--speed-triple-1200-rs--na',808846667,-28.42,'underpriced'),
  ('triumph--speed-twin-1200--na',607213100,-1.2,'fair'),
  ('triumph--speed-twin-1200-rs--na',567816467,16.92,'fair'),
  ('triumph--speed-twin-900--na',435323378,-8.14,'fair'),
  ('triumph--street-triple-765-r--na',323731800,12.72,'fair'),
  ('triumph--street-triple-765-rs--na',325472167,36.72,'overpriced'),
  ('triumph--tiger-1200-gt-explorer--na',716546867,-8.03,'fair'),
  ('triumph--tiger-1200-gt-pro--na',678267822,-8.74,'fair'),
  ('triumph--tiger-1200-rally-explorer--na',744167444,-8.76,'fair'),
  ('triumph--tiger-1200-rally-pro--na',716546867,-10.82,'fair'),
  ('triumph--tiger-850-sport--na',417562711,-11.63,'fair'),
  ('triumph--tiger-900-gt--na',416885633,1.95,'fair'),
  ('triumph--tiger-900-gt-pro--na',418562967,19.43,'fair'),
  ('triumph--tiger-900-rally-pro--na',448808200,18.07,'fair'),
  ('triumph--tiger-sport-660--na',291604400,2.84,'fair'),
  ('triumph--tiger-sport-800--na',386658867,3.42,'fair'),
  ('triumph--trident-660--na',315236897,-12.76,'fair'),
  ('voge--voge-ds900x--na',465346833,-31.23,'underpriced'),
  ('yamaha--mt-03--na',136601133,-5.56,'fair'),
  ('yamaha--mt-07--na',396364300,-39.7,'underpriced'),
  ('yamaha--mt-07-ban-tieu-chuan--2026',402465744,-40.62,'underpriced'),
  ('yamaha--mt-09--2026',331606333,-9.83,'fair'),
  ('yamaha--mt-09--na--c',334813000,-10.7,'fair'),
  ('yamaha--mt-09-sp--2026',331606333,-3.8,'fair'),
  ('yamaha--mt-09-sp--na--c',309673333,3.01,'fair'),
  ('yamaha--mt-10--na',496950456,-5.62,'fair'),
  ('yamaha--mt-10-new-model--na',505251656,-1.24,'fair'),
  ('yamaha--mt-10-sp--na',518663900,9.7,'fair'),
  ('yamaha--r3--2026',133806100,-1.35,'fair'),
  ('yamaha--r7--na',275823333,-2.47,'fair'),
  ('yamaha--tenere-700--na',276440367,33.48,'overpriced'),
  ('yamaha--tracer-9--2021',359166000,2.74,'fair'),
  ('yamaha--tracer-9--2026',372351333,-14.33,'fair'),
  ('yamaha--tracer-9-gt--2021',361649000,15.86,'fair'),
  ('yamaha--tracer-9-gt--2026',393307533,-8.72,'fair'),
  ('yamaha--xsr700--na',268753900,-8.84,'fair'),
  ('yamaha--xsr900--na',344210333,4.3,'fair'),
  ('yamaha--yzf-r9--na',320053333,5.92,'fair')
) as v(model_key, pred, resid, flag)
where m.model_key = v.model_key;

-- 4. index cho frontend lọc theo cờ
create index if not exists idx_models_value_flag
  on public.models (price_value_flag) where price_value_flag is not null;

-- 5. NỐI CỘT VÀO VIEW — BẮT BUỘC.
--    v_models_clean liệt kê cột tường minh nên cột mới KHÔNG tự xuất hiện.
--    Thiếu bước này, query qua view sẽ báo "column does not exist".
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
  price_predicted_vnd, price_residual_pct, price_value_flag
from public.models
where is_recommendable and not needs_review;

create or replace view public.v_models_analysis
with (security_invoker = true) as
select *
from public.v_models_clean
where is_big_displacement;
