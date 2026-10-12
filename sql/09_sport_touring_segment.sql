-- =====================================================================
-- Migration 09: add the sport_touring segment (hand-written, idempotent)
--
-- The segment taxonomy now has two levels (decision 2026-10-12):
--   category  the style of the bike (sport, naked, supermoto, adventure, dual_sport,
--             sport_touring, touring, bagger, cruiser, bobber, power_cruiser, classic, retro,
--             scrambler), set upstream in build_canonical.py
--   segment   the 7 groups used for statistics, ML and the advisor (mapped from category by
--             SEGMENT_MAP in scripts/prepare_for_db.py)
-- Sport tourers (Tracer 9, F 900 XR, Tiger Sport ...) were in `touring` with baggers and full
-- dressers three to five times their price; they get their own segment.
--
-- Run BEFORE scripts/load_to_supabase.py, which writes the new values. Data only otherwise:
-- the column and the views are unchanged.
-- =====================================================================

alter table public.models drop constraint if exists models_segment_chk;
alter table public.models add constraint models_segment_chk check (
  segment is null or segment in
    ('sport','naked','adventure','sport_touring','touring','cruiser','retro'));
