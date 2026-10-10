-- =====================================================================
-- MotoVN — schema Supabase
-- Chạy toàn bộ file này trong Supabase SQL Editor (idempotent, chạy lại được)
-- =====================================================================

-- ---------------------------------------------------------------------
-- TABLE: models  (1 dòng = 1 SKU)
-- ---------------------------------------------------------------------
create table if not exists public.models (
  id                      bigint generated always as identity primary key,
  model_key               text        not null unique,

  -- định danh
  brand                   text        not null,
  model_name              text        not null,
  model_name_raw          text,
  model_year              int,
  category                text        not null,
  segment                 text,
  category_source         text,

  -- thông số
  displacement_cc         numeric(7,1),
  cylinders               smallint,
  horsepower_hp           numeric(6,2),
  torque_nm               numeric(6,2),
  weight_kg               numeric(6,1),
  weight_type             text,
  seat_height_mm          numeric(6,1),
  tank_liter              numeric(5,2),

  -- provenance từng trường thông số
  displacement_cc_source  text,
  cylinders_source        text,
  horsepower_hp_source    text,
  torque_nm_source        text,
  weight_kg_source        text,
  seat_height_mm_source   text,
  tank_liter_source       text,

  -- giá
  price_vnd               bigint,
  price_status            text        not null default 'undetermined',
  price_vnd_source        text,
  price_vnd_estimate      bigint,
  price_estimate_basis    text,
  estimate_is_weak        boolean     not null default false,
  price_is_odd            boolean     not null default false,

  -- trường dẫn xuất (phục vụ EDA / RAG)
  power_to_weight         numeric(8,4),
  price_per_cc            numeric(12,1),
  price_band              text,

  -- nguồn
  spec_source             text,
  spec_source_market      text,
  spec_is_foreign         boolean     not null default false,
  source_url_crawl        text,
  source_url_pdf          text,
  pdf_notes               text,

  -- kiểm soát chất lượng
  match_status            text        not null,
  is_recommendable        boolean     not null default true,
  needs_review            boolean     not null default false,
  flag_price              boolean     not null default false,
  flag_torque             boolean     not null default false,
  flag_range              boolean     not null default false,

  scraped_at              date,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),

  -- --------------- ràng buộc nghiệp vụ ---------------
  constraint models_price_status_chk check (
    price_status in ('official_listed','on_request','undetermined')),

  constraint models_match_status_chk check (
    match_status in ('crawl_only','matched','pdf_only')),

  constraint models_segment_chk check (
    segment is null or segment in
      ('sport','naked','adventure','cruiser','touring','retro')),

  -- giá niêm yết VN hợp lý: 30tr – 3 tỷ
  constraint models_price_range_chk check (
    price_vnd is null or price_vnd between 30000000 and 3000000000),
  constraint models_estimate_range_chk check (
    price_vnd_estimate is null or price_vnd_estimate between 30000000 and 3000000000),

  -- (Đã bỏ ràng buộc "giá tròn nghìn". Giá lẻ được GIỮ lại và đánh dấu bằng
  --  cột price_is_odd + needs_review thay vì bị chặn/null, theo quyết định giữ
  --  dữ liệu. Truy vấn xe cần review: WHERE price_is_odd OR needs_review.)

  -- giá PDF nước ngoài KHÔNG BAO GIỜ được dùng làm giá VN.
  -- Lưu ý: ràng buộc bám vào NGUỒN GIÁ (price_vnd_source), không phải nguồn spec.
  -- Spec lấy từ PDF nước ngoài + giá lấy từ crawl VN là hợp lệ (vd Royal Enfield).
  constraint models_price_source_chk check (
    price_vnd_source is null or price_vnd_source in ('crawl','dealer','estimated')),
  constraint models_no_foreign_pdf_price_chk check (
    not (spec_is_foreign and price_vnd is not null and price_vnd_source like 'pdf%')),

  -- official_listed thì bắt buộc phải có giá, và ngược lại
  constraint models_price_consistency_chk check (
    (price_status = 'official_listed') = (price_vnd is not null))
);

-- ---------------------------------------------------------------------
-- TABLE: price_history  (long format, 1 dòng = 1 lần quan sát)
-- ---------------------------------------------------------------------
create table if not exists public.price_history (
  id           bigint generated always as identity primary key,
  model_key    text        not null
               references public.models(model_key)
               on update cascade on delete cascade,
  observed_at  date        not null,
  price_vnd    bigint,
  price_status text        not null default 'undetermined',
  price_is_odd boolean     not null default false,
  source_url   text,
  created_at   timestamptz not null default now(),

  constraint price_history_uk unique (model_key, observed_at),
  constraint price_history_status_chk check (
    price_status in ('official_listed','on_request','undetermined'))
  -- (Đã bỏ price_history_round_chk — giá lẻ được giữ + cờ price_is_odd)
);

-- ---------------------------------------------------------------------
-- INDEXES
-- ---------------------------------------------------------------------
create index if not exists idx_models_brand       on public.models (brand);
create index if not exists idx_models_segment     on public.models (segment);
create index if not exists idx_models_category    on public.models (category);
create index if not exists idx_models_brand_seg   on public.models (brand, segment);
create index if not exists idx_models_price       on public.models (price_vnd)
  where price_vnd is not null;
create index if not exists idx_models_reco        on public.models (is_recommendable)
  where is_recommendable;
create index if not exists idx_models_cc          on public.models (displacement_cc);
create index if not exists idx_ph_model_observed  on public.price_history (model_key, observed_at desc);

-- tìm kiếm text cho tầng RAG (trigram)
-- extension đặt ở schema `extensions` (không để trong public — chuẩn Supabase),
-- nên phải gọi opclass đầy đủ: extensions.gin_trgm_ops
create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;
create index if not exists idx_models_name_trgm
  on public.models using gin (model_name extensions.gin_trgm_ops);

-- ---------------------------------------------------------------------
-- TRIGGER updated_at
-- ---------------------------------------------------------------------
-- search_path = '' để hàm không phụ thuộc search_path của caller (chống
-- schema hijacking); vì vậy mọi tên bên trong phải qualified đầy đủ.
create or replace function public.touch_updated_at()
returns trigger language plpgsql
set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists trg_models_touch on public.models;
create trigger trg_models_touch
  before update on public.models
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- VIEWS cho EDA / API
-- Tất cả đều security_invoker = true: view chạy bằng quyền + RLS của người
-- truy vấn, không phải của owner. Nếu bỏ, view sẽ bypass RLS bên dưới.
-- ---------------------------------------------------------------------

-- tập sạch dùng cho EDA và tầng gợi ý
create or replace view public.v_models_clean
with (security_invoker = true) as
select *
from public.models
where is_recommendable
  and not needs_review;

-- giá hiệu dụng: giá thật nếu có, không thì ước lượng (có gắn cờ nguồn)
create or replace view public.v_models_priced
with (security_invoker = true) as
select
  m.*,
  coalesce(m.price_vnd, m.price_vnd_estimate)          as price_effective_vnd,
  case
    when m.price_vnd is not null          then 'listed'
    when m.price_vnd_estimate is not null then 'estimated'
    else 'unknown'
  end                                                   as price_effective_kind
from public.v_models_clean m;

-- định vị giá theo phân khúc (percentile trong segment)
create or replace view public.v_segment_positioning
with (security_invoker = true) as
select
  segment,
  brand,
  model_key,
  model_name,
  displacement_cc,
  price_effective_vnd,
  price_effective_kind,
  round(percent_rank() over (
    partition by segment order by price_effective_vnd) :: numeric, 3) as price_pct_in_segment,
  round(avg(price_effective_vnd) over (partition by segment)) as segment_avg_price,
  round(price_effective_vnd
        - avg(price_effective_vnd) over (partition by segment)) as diff_vs_segment_avg
from public.v_models_priced
where price_effective_vnd is not null;

-- biến động giá giữa các lần crawl
create or replace view public.v_price_changes
with (security_invoker = true) as
select
  model_key,
  observed_at,
  price_vnd,
  lag(price_vnd) over (partition by model_key order by observed_at) as prev_price_vnd,
  price_vnd - lag(price_vnd) over (partition by model_key order by observed_at) as delta_vnd
from public.price_history
where price_vnd is not null;

-- ---------------------------------------------------------------------
-- RLS: publishable chỉ được đọc; ghi bằng secret key (bypass RLS)
-- ---------------------------------------------------------------------
alter table public.models        enable row level security;
alter table public.price_history enable row level security;

drop policy if exists "read models" on public.models;
create policy "read models" on public.models
  for select to anon, authenticated using (true);

drop policy if exists "read price_history" on public.price_history;
create policy "read price_history" on public.price_history
  for select to anon, authenticated using (true);
  