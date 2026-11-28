from __future__ import annotations
 
import re
import sys
import unicodedata
from pathlib import Path
 
import numpy as np
import pandas as pd
 
ROOT = Path(__file__).resolve().parents[2]  # scripts/pipeline -> project root
SRC = ROOT / "data" / "raw" / "canonical_master.csv"
# File lịch sử giá THẬT do scraper xuất (build_price_history.py). Nếu chưa có,
# script sẽ bootstrap 1 snapshot từ canonical_master (chỉ để không vỡ pipeline).
SRC_HISTORY = ROOT / "data" / "raw" / "price_history.csv"
OUT_MODELS = ROOT / "data" / "processed" / "models_ready.csv"
OUT_HISTORY = ROOT / "data" / "processed" / "price_history_ready.csv"
OUT_ISSUES = ROOT / "data" / "processed" / "issues_report.csv"
# model years from the user's register, matched by scripts/pipeline/extract_model_years.py
REGISTER = ROOT / "data" / "specs" / "model_year_register.csv"
# product images chosen by hand where the crawl found none or a poor one (user, 2026-11-01)
MANUAL_IMAGES = ROOT / "data" / "images" / "manual_images.csv"
LOCAL_IMAGES = ROOT / "frontend" / "public" / "bike-images"   # served by the site as /bike-images/
# standard equipment from the user's register, read by scripts/pipeline/extract_equipment.py
# (user decisions 2026-11-01); loaded into the equip_* columns of sql/11
EQUIPMENT = ROOT / "data" / "specs" / "equipment_register.csv"
EQUIP_FLAGS = ["riding_modes", "traction_control", "cornering_abs", "quickshifter", "cruise_control",
               "tft_display", "connectivity", "electronic_suspension", "heated_grips", "keyless", "tpms",
               "luggage_included", "brembo", "ohlins_suspension"]
 
# ---- ngưỡng sanity (giá niêm yết VN, đã VAT) ----
PRICE_MIN, PRICE_MAX = 30_000_000, 3_000_000_000

# Prices that are not a round thousand but were checked by hand against the official listing.
# They keep price_is_odd (a true description) but are NOT sent to needs_review, so they stay in
# the analysis views. The exact price must match: a different odd value is reviewed again.
VERIFIED_ODD_PRICES = {
    "harley-davidson--nightster--na": 599_900_900,   # listed as such by Harley-Davidson VN (user, 2026-10-11)
}

# Models that a newer model replaces (user decision 2026-10-11, widened 2026-10-13). Market
# statistics exclude them (v_models_market) because they duplicate a bike still on sale;
# discontinued models with NO replacement stay in, since they widen the data's coverage.
# An older model year the distributor still lists next to its replacement (old stock) is
# superseded too (user decision 2026-10-13). Value = model_key of the successor, or None when the
# successor is real but not crawled yet.
SUPERSEDED_BY = {
    "bmw--s-1000-r--2022": "bmw--s-1000-r--2025",
    "honda--cb650r--2024": "honda--cb650r--2026",
    "honda--cbr650r--2024": "honda--cbr650r--2026",
    "kawasaki--kle500--na": "kawasaki--kle500-se--na",
    "kawasaki--vulcan-s--na": "kawasaki--vulcan-s-abs--na",
    "yamaha--mt-07--2023": "yamaha--mt-07-ban-tieu-chuan--2026",
    "yamaha--mt-09--2023": "yamaha--mt-09--2026",
    "yamaha--mt-09-sp--2023": "yamaha--mt-09-sp--2026",
    # same platform (Japan: GB350); Honda VN launched the GB350S in October 2026
    "honda--cb350-h-ness--na": "honda--gb350s--na",
    # older model years still listed next to their replacement (user decision 2026-10-13)
    "honda--cb500-hornet--2023": "honda--cb500-hornet--2026",
    "honda--cbr500r--2024": "honda--cbr500r--2026",
    "honda--nx500--2023": "honda--nx500--2026",
    "yamaha--mt-10--na": "yamaha--mt-10-new-model--na",
    "yamaha--tracer-9--2023": "yamaha--tracer-9--2026",
    "yamaha--tracer-9-gt--2023": "yamaha--tracer-9-gt--2026",
    # Re-crawl 2026-10-30: Yamaha now lists one XS155R, on the 2025 page, under the plain name
    "yamaha--xs155r--2025": "yamaha--xs155r--na",
    # Ducati, re-crawl 2026-10-30: ducativietnam.com moved to ducatiasiapacific.com/vietnam. The
    # models now listed carry the user's model years (data/specs/All Brand Model.docx), so the
    # rows crawled until 2026-10-13 (no year) are the older versions they replace. Hypermotard
    # 950 -> V2 and Monster 937 -> Monster (890 cc) are new generations of the same model line.
    # The SuperSport 950 S has no successor and stays in the market population.
    "ducati--desertx--na": "ducati--desertx--2025",
    "ducati--diavel-v4--na": "ducati--diavel-v4--2025",
    "ducati--hypermotard-698-mono--na": "ducati--hypermotard-698-mono--2024",
    "ducati--hypermotard-950--na": "ducati--hypermotard-v2--na",
    "ducati--hypermotard-950-rve--na": "ducati--hypermotard-v2--na",
    "ducati--hypermotard-950-sp--na": "ducati--hypermotard-v2-sp--na",
    "ducati--monster-937--na": "ducati--monster--na",
    "ducati--multistrada-v2-s--na": "ducati--multistrada-v2-s--2025",
    "ducati--multistrada-v4-rs--2023": "ducati--multistrada-v4-rs--2026",
    "ducati--multistrada-v4-s--na": "ducati--multistrada-v4-s--2025",
    "ducati--panigale-v2-s--na": "ducati--panigale-v2-s--2025",
    "ducati--panigale-v4-s--na": "ducati--panigale-v4-s--2025",
    "ducati--scrambler-full-throttle--na": "ducati--scrambler-full-throttle--2025",
    "ducati--scrambler-icon--2023": "ducati--scrambler-icon--2026",
    "ducati--scrambler-nightshift--na": "ducati--scrambler-nightshift--2025",
    "ducati--streetfighter-v2--na": "ducati--streetfighter-v2--2025",
    "ducati--streetfighter-v4-s--na": "ducati--streetfighter-v4-s--2025",
}
# mô-men hợp lý theo dung tích: xấp xỉ 0.05–0.14 Nm/cc
TORQUE_PER_CC_MIN, TORQUE_PER_CC_MAX = 0.040, 0.150
 
# category (style, set upstream) -> segment (the 7 groups used for statistics, ML and the advisor)
SEGMENT_MAP = {
    "sport": "sport",
    "naked": "naked",
    "supermoto": "naked",
    "adventure": "adventure",
    "dual_sport": "adventure",
    "sport_touring": "sport_touring",
    "touring": "touring",
    "bagger": "touring",
    "cruiser": "cruiser",
    "bobber": "cruiser",
    "power_cruiser": "cruiser",
    "scrambler": "retro",
    "classic": "retro",
    "retro": "retro",
}
 
FAKE_NULLS = {"nan", "none", "null", "n/a", "na", ""}
 
issues: list[dict] = []
 
 
def log(row: pd.Series, field: str, kind: str, old, new, note: str) -> None:
    issues.append(
        {
            "brand": row.get("brand"),
            "model_name": row.get("model_name"),
            "field": field,
            "issue": kind,
            "old_value": old,
            "new_value": new,
            "note": note,
        }
    )
 
 
# ------------------------------------------------------------------ helpers
def slugify(text: str) -> str:
    """'Monster+' -> 'monster-plus' ; 'Bonneville T120' -> 'bonneville-t120'."""
    t = str(text).strip().lower()
    t = unicodedata.normalize("NFD", t)
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    t = t.replace("đ", "d")
    t = t.replace("+", " plus ")  # Monster vs Monster+ KHÔNG được trùng key
    t = t.replace("&", " and ")
    t = re.sub(r"[^a-z0-9]+", "-", t)
    return re.sub(r"-{2,}", "-", t).strip("-")
 
 
def clean_str(s: pd.Series) -> pd.Series:
    """Bỏ khoảng trắng thừa, đổi chuỗi giả thành NA thật."""
    def _one(v):
        if v is None or (isinstance(v, float) and pd.isna(v)) or v is pd.NA:
            return None
        v = str(v).strip()
        return None if v.lower() in FAKE_NULLS else v
 
    return pd.Series([_one(v) for v in s.astype("object")], index=s.index, dtype="object")
 
 
def make_key(row: pd.Series) -> str:
    year = row["model_year"]
    year_part = "na" if pd.isna(year) else str(int(year))
    return f"{slugify(row['brand'])}--{slugify(row['model_name'])}--{year_part}"
 
 
def dedupe_keys(keys: pd.Series, df: pd.DataFrame) -> pd.Series:
    """Còn đụng độ sau khi thêm brand+year -> gắn hậu tố nguồn rồi số thứ tự."""
    keys = keys.copy()
    dup_mask = keys.duplicated(keep=False)
    if dup_mask.any():
        # phân biệt bằng match_status trước (crawl vs pdf) — có ý nghĩa hơn số đếm
        keys.loc[dup_mask] = keys.loc[dup_mask] + "--" + df.loc[dup_mask, "match_status"].map(
            {"crawl_only": "c", "matched": "c", "pdf_only": "p"}
        ).fillna("x")
    seen: dict[str, int] = {}
    final = []
    for k in keys:
        if k in seen:
            seen[k] += 1
            final.append(f"{k}-{seen[k]}")
        else:
            seen[k] = 1
            final.append(k)
    return pd.Series(final, index=keys.index)
 
 
def _strip_year(name: str) -> str:
    """'S 1000 R 2022' -> 'S 1000 R'. History nhét năm vào tên, canonical thì tách ra."""
    return re.sub(r"\b(19|20)\d{2}\b", " ", str(name)).strip()
 
 
def _match_key(brand: str, model_name: str) -> str:
    """
    Khoá KHỚP giữa history và models: chỉ brand + model_name (đã bóc năm),
    KHÔNG gồm year. Vì cùng 1 xe, history hay nhét year vào tên còn canonical
    tách year ra cột riêng -> nếu đưa year vào khoá sẽ không khớp.
    """
    return f"{slugify(brand)}--{slugify(_strip_year(model_name))}"
 
 
# cột trong file history của scraper có thể đặt tên khác nhau -> nhận diện linh hoạt
_HIST_ALIASES = {
    "observed_at": ["observed_at", "scraped_at", "date", "crawl_date", "snapshot_date"],
    "price_vnd": ["price_vnd", "price", "gia", "gia_vnd"],
    "price_status": ["price_status", "status"],
    "source_url": ["source_url", "source_url_crawl", "url", "price_source_url"],
}
 
 
def _pick_col(cols: list[str], candidates: list[str]) -> str | None:
    low = {c.lower(): c for c in cols}
    for cand in candidates:
        if cand.lower() in low:
            return low[cand.lower()]
    return None
 
 
def build_price_history(models_df: pd.DataFrame) -> pd.DataFrame:
    """
    Dựng bảng price_history_ready.
 
    Ưu tiên đọc file THẬT từ scraper (data/raw/price_history.csv, output của
    build_price_history.py). File này khoá theo brand+model_name+model_year;
    ta map về model_key đã dedup của bảng models để bảo toàn FK.
 
    Nếu chưa có file thật -> bootstrap 1 snapshot từ canonical_master
    (chỉ để pipeline không vỡ; KHÔNG phải chuỗi thời gian thật).
    """
    # ---- map (brand, model đã bóc năm) -> model_key ĐÃ DEDUP ----
    # Khi 1 match_key ứng nhiều dòng (parallel SKU nhiều năm, crawl vs pdf):
    # ưu tiên dòng CÓ GIÁ, rồi crawl_only/matched, rồi năm mới nhất —
    # vì price_history nói về giá và ta muốn gắn vào SKU bán thực tế.
    tmp = models_df.copy()
    tmp["_mk"] = tmp.apply(lambda r: _match_key(r["brand"], r["model_name"]), axis=1)
    tmp["_has_price"] = tmp["price_vnd"].notna()
    tmp["_is_crawl"] = tmp["match_status"].isin(["crawl_only", "matched"])
    tmp["_year"] = tmp["model_year"].fillna(-1)
    tmp = tmp.sort_values(["_has_price", "_is_crawl", "_year"], ascending=False)
    base_to_key = tmp.drop_duplicates("_mk", keep="first").set_index("_mk")["model_key"].to_dict()
 
    if SRC_HISTORY.exists():
        raw = pd.read_csv(SRC_HISTORY)
        print(f"\n  [history] đọc file THẬT {SRC_HISTORY.name}: {len(raw)} dòng")
 
        need = {"brand", "model_name"}
        if not need.issubset({c.lower() for c in raw.columns}):
            print(f"  ! file history thiếu cột brand/model_name -> bootstrap thay thế")
        else:
            # chuẩn hoá tên cột
            ren = {}
            for canon, alias in _HIST_ALIASES.items():
                got = _pick_col(list(raw.columns), alias)
                if got and got != canon:
                    ren[got] = canon
            raw = raw.rename(columns=ren)
            for c in ("brand", "model_name"):
                raw[c] = raw[c].astype(str).str.strip()
            if "model_year" not in raw.columns:
                raw["model_year"] = np.nan
            if "price_status" not in raw.columns:
                raw["price_status"] = "official_listed"
            if "source_url" not in raw.columns:
                raw["source_url"] = None
 
            raw["_mk"] = raw.apply(lambda r: _match_key(r["brand"], r["model_name"]), axis=1)
            raw["model_key"] = raw["_mk"].map(base_to_key)
            # Prefer the exact key (brand + name + year) so parallel model years
            # (CB650R 2024/2026, S 1000 R 2022/2025, ...) don't collapse onto one model_key.
            # The name-only match above stays as fallback.
            exact = raw.apply(make_key, axis=1)
            known = set(models_df["model_key"])
            raw.loc[exact.isin(known), "model_key"] = exact[exact.isin(known)]
 
            orphan = raw[raw["model_key"].isna()]
            if not orphan.empty:
                print(f"  ! {len(orphan)} dòng history KHÔNG khớp model nào -> bỏ:")
                for _, o in orphan.drop_duplicates("_mk").head(10).iterrows():
                    print(f"      {o['brand']} | {o['model_name']} | year={o.get('model_year')}")
                raw = raw[raw["model_key"].notna()]
 
            raw["observed_at"] = pd.to_datetime(
                raw["observed_at"], errors="coerce"
            ).dt.strftime("%Y-%m-%d")
            raw["price_vnd"] = pd.to_numeric(raw["price_vnd"], errors="coerce")
            raw["price_vnd"] = raw["price_vnd"].astype("Float64").round().astype("Int64")
 
            # NGOÀI DẢI -> null (hỏng thật)
            oor = raw["price_vnd"].notna() & (
                (raw["price_vnd"] < 30_000_000) | (raw["price_vnd"] > 3_000_000_000)
            )
            if oor.any():
                print(f"  ! null-hoá {int(oor.sum())} giá history ngoài dải")
                raw.loc[oor, "price_vnd"] = pd.NA
 
            # KHÔNG TRÒN NGHÌN -> GIỮ, gắn cờ (nếu build_price_history chưa gắn thì tự tính)
            if "price_is_odd" not in raw.columns:
                raw["price_is_odd"] = False
            raw["price_is_odd"] = (
                raw["price_is_odd"].fillna(False).astype(bool)
                | (raw["price_vnd"].notna() & (raw["price_vnd"] % 1000 != 0))
            )
            if raw["price_is_odd"].any():
                print(f"  ! {int(raw['price_is_odd'].sum())} quan sát giá lẻ (giữ + cờ price_is_odd)")
 
            hist = raw[["model_key", "observed_at", "price_vnd",
                        "price_status", "price_is_odd", "source_url"]]
            hist = hist.dropna(subset=["observed_at"])
            hist = hist.drop_duplicates(["model_key", "observed_at"], keep="last")
            hist = hist.sort_values(["model_key", "observed_at"])
 
            n_models = hist["model_key"].nunique()
            n_snap = hist["observed_at"].nunique()
            changed = (hist.groupby("model_key")["price_vnd"].nunique() > 1).sum()
            print(f"  [history] {len(hist)} quan sát | {n_models} xe | "
                  f"{n_snap} mốc thời gian | {changed} xe có đổi giá")
            return hist
 
    # ---- fallback: bootstrap 1 snapshot ----
    print(f"\n  [history] CHƯA có {SRC_HISTORY.name} -> bootstrap 1 snapshot từ canonical")
    print(f"            (chạy build_price_history.py bên scraper để có chuỗi thời gian thật)")
    boot = models_df.loc[
        models_df["price_vnd"].notna() | models_df["price_status"].eq("on_request"),
        ["model_key", "scraped_at", "price_vnd", "price_status", "source_url_crawl"],
    ].rename(columns={"scraped_at": "observed_at", "source_url_crawl": "source_url"})
    boot = boot.drop_duplicates(["model_key", "observed_at"], keep="last")
    boot["price_is_odd"] = (boot["price_vnd"].notna() & (boot["price_vnd"] % 1000 != 0)).astype(bool)
    boot = boot[["model_key", "observed_at", "price_vnd", "price_status", "price_is_odd", "source_url"]]
    return boot
 
 
# ------------------------------------------------------------------ main
def main() -> int:
    if not SRC.exists():
        print(f"ERROR: không thấy {SRC}")
        return 1
 
    df = pd.read_csv(SRC)
    n0 = len(df)
    print(f"Đọc {SRC.name}: {n0} dòng x {len(df.columns)} cột\n")
 
    # ---------- 1. dọn chuỗi ----------
    str_cols = [c for c in df.columns if df[c].dtype.kind not in "fbi"]
    for c in str_cols:
        before_bad = df[c].astype("object").astype(str).str.strip().str.lower().isin(FAKE_NULLS).sum()
        real_null = df[c].isna().sum()
        df[c] = clean_str(df[c])
        if before_bad > real_null:
            print(f"  [str] {c}: {before_bad - real_null} chuỗi giả -> NULL")
 
    df["brand"] = df["brand"].str.strip()
    df["model_name"] = df["model_name"].str.strip()
 
    # ---------- 2. model_key ----------
    old_dup = df["model_key"].duplicated().sum()
    df["model_key_old"] = df["model_key"]
    df["model_key"] = df.apply(make_key, axis=1)
    df["model_key"] = dedupe_keys(df["model_key"], df)
    new_dup = df["model_key"].duplicated().sum()
    print(f"\n  [key] model_key cũ trùng: {old_dup} -> mới trùng: {new_dup}")
    assert new_dup == 0, "model_key vẫn còn trùng"
 
    # ---------- 3. sanity: giá ----------
    df["needs_review"] = False
    p = df["price_vnd"]
    bad_price = p.notna() & (~p.between(PRICE_MIN, PRICE_MAX))
    for i in df.index[bad_price]:
        log(df.loc[i], "price_vnd", "out_of_range", p[i], None,
            f"ngoài dải {PRICE_MIN:,}–{PRICE_MAX:,}")
 
    # giá KHÔNG TRÒN NGHÌN -> GIỮ, gắn cờ review (quyết định: không mất dữ liệu)
    odd_price = p.notna() & (p % 1000 != 0)
    df["price_is_odd"] = odd_price.astype(bool)
    for i in df.index[odd_price]:
        log(df.loc[i], "price_vnd", "not_round_1000", p[i], p[i],
            "giá lẻ không tròn nghìn -> GIỮ, gắn cờ price_is_odd để review")
    verified = df.apply(lambda r: VERIFIED_ODD_PRICES.get(r["model_key"]) == r["price_vnd"], axis=1)
    df.loc[odd_price & ~verified, "needs_review"] = True
    if (odd_price & verified).any():
        print(f"  [price] {int((odd_price & verified).sum())} verified odd price(s) kept out of review")
 
    # chỉ giá NGOÀI DẢI mới null (hỏng thật)
    df.loc[bad_price, "price_vnd"] = np.nan
    df.loc[bad_price, "price_status"] = "undetermined"
    df.loc[bad_price, "needs_review"] = True
    print(f"  [price] null-hoá {int(bad_price.sum())} giá ngoài dải | "
          f"giữ {int(odd_price.sum())} giá lẻ (cờ price_is_odd)")
 
    # ---------- 4. sanity: mô-men ----------
    ratio = df["torque_nm"] / df["displacement_cc"]
    bad_tq = (
        df["torque_nm"].notna()
        & df["displacement_cc"].notna()
        & (df["displacement_cc"] > 0)
        & (~ratio.between(TORQUE_PER_CC_MIN, TORQUE_PER_CC_MAX))
    )
    for i in df.index[bad_tq]:
        log(df.loc[i], "torque_nm", "implausible_ratio", df.at[i, "torque_nm"], None,
            f"{ratio[i]:.3f} Nm/cc, ngoài dải {TORQUE_PER_CC_MIN}–{TORQUE_PER_CC_MAX}")
    df.loc[bad_tq, "torque_nm"] = np.nan
    df.loc[bad_tq, "needs_review"] = True
    print(f"  [torque] null-hoá {int(bad_tq.sum())} mô-men bất hợp lý")
 
    # ---------- 5. sanity: price_estimate ----------
    e = df["price_vnd_estimate"]
    bad_est = e.notna() & (~e.between(PRICE_MIN, PRICE_MAX))
    for i in df.index[bad_est]:
        log(df.loc[i], "price_vnd_estimate", "out_of_range", e[i], None,
            "hồi quy cho kết quả vô lý")
    df.loc[bad_est, "price_vnd_estimate"] = np.nan
    df.loc[bad_est, "price_estimate_basis"] = None
    df.loc[bad_est, "needs_review"] = True
 
    # estimate từ hồi quy r2 thấp -> giữ nhưng đánh dấu
    # astype("string"): column is all-empty in crawl-only data -> pandas reads float, .str fails
    r2 = df["price_estimate_basis"].astype("string").str.extract(r"r2=([\d.]+)", expand=False).astype(float)
    weak = r2.notna() & (r2 < 0.60)
    df["estimate_is_weak"] = weak.fillna(False)
    for i in df.index[weak.fillna(False)]:
        log(df.loc[i], "price_vnd_estimate", "weak_regression",
            df.at[i, "price_vnd_estimate"], df.at[i, "price_vnd_estimate"],
            f"r2={r2[i]:.2f} — dùng thận trọng trong EDA")
    print(f"  [est] {int(bad_est.sum())} estimate vô lý bị null, {int(weak.fillna(False).sum())} estimate r2<0.6 bị đánh dấu")
 
    # ---------- 6. segment ----------
    df["segment"] = df["category"].map(SEGMENT_MAP)
    unmapped = df.loc[df["segment"].isna() & df["category"].notna(), "category"].unique()
    if len(unmapped):
        print(f"  ! category chưa map: {list(unmapped)}")
 
    # ---------- 7. is_recommendable ----------
    # pdf_only + không có giá VN = bản spec nước ngoài, trùng với dòng crawl -> không đưa vào gợi ý
    df["is_recommendable"] = ~(
        (df["match_status"] == "pdf_only") & df["price_vnd"].isna()
    )
    print(f"  [scope] is_recommendable=False: {int((~df['is_recommendable']).sum())} dòng")
 
    # ---------- 8. feature engineering ----------
    df["power_to_weight"] = (df["horsepower_hp"] / df["weight_kg"]).round(4)
    # phân khối lớn = scope đề tài. Xe <200cc (Yamaha 155, Aprilia 125, W175...)
    # GIỮ trong DB nhưng loại khỏi phân tích giá phân khúc để không kéo lệch.
    df["is_big_displacement"] = (df["displacement_cc"] >= 200).fillna(False).astype(bool)
    df["price_per_cc"] = (df["price_vnd"] / df["displacement_cc"]).round(0)
    bands = [0, 200e6, 400e6, 700e6, 1.2e9, np.inf]
    labels = ["<200tr", "200-400tr", "400-700tr", "700tr-1.2ty", ">1.2ty"]
    df["price_band"] = pd.cut(df["price_vnd"], bins=bands, labels=labels, right=False)
    df["price_band"] = df["price_band"].astype("object").where(df["price_vnd"].notna(), None)
 
    # ---------- 8b. superseded models ----------
    keys = set(df["model_key"])
    status = dict(zip(df["model_key"], df["model_status"]))
    for old, new in SUPERSEDED_BY.items():
        assert old in keys, f"SUPERSEDED_BY: unknown model_key {old}"
        # a still-listed old model needs a named successor (never None): it is old stock of it
        assert status[old] == "discontinued" or new is not None, f"SUPERSEDED_BY: {old} is on sale with no successor"
        if new is not None:
            assert new in keys, f"SUPERSEDED_BY: unknown successor {new}"
            # a successor may itself be off sale (Ducati's 2026 range, 2026-11-22) only when the
            # old model is too; it then stands for the line in the market set, so no chains
            if status[new] == "discontinued":
                assert status[old] == "discontinued", f"SUPERSEDED_BY: {old} is on sale, successor {new} is not"
            assert new not in SUPERSEDED_BY, f"SUPERSEDED_BY: successor {new} is itself superseded"
    df["is_superseded"] = df["model_key"].isin(SUPERSEDED_BY.keys())
    df["superseded_by"] = df["model_key"].map(SUPERSEDED_BY)
    still_listed = int((df["is_superseded"] & (df["model_status"] == "continued")).sum())
    print(f"  [status] {int(df['is_superseded'].sum())} models marked superseded "
          f"({still_listed} still listed by the distributor)")

    # ---------- 9. kiểu dữ liệu ----------
    df["model_year"] = df["model_year"].astype("Float64").round().astype("Int64")
    for c in ["price_vnd", "price_vnd_estimate"]:
        df[c] = df[c].astype("Float64").round().astype("Int64")
    for c in ["spec_is_foreign", "flag_price", "flag_torque", "flag_range",
              "needs_review", "estimate_is_weak", "is_recommendable"]:
        df[c] = df[c].astype(bool)
    df["scraped_at"] = pd.to_datetime(df["scraped_at"], errors="coerce").dt.strftime("%Y-%m-%d")
 
    # ---------- 10. xuất ----------
    model_cols = [
        "model_key", "brand", "model_name", "model_name_raw", "model_year",
        "category", "segment", "category_source",
        "displacement_cc", "cylinders", "horsepower_hp", "torque_nm",
        "weight_kg", "weight_type", "seat_height_mm", "tank_liter",
        "displacement_cc_source", "cylinders_source", "horsepower_hp_source",
        "torque_nm_source", "weight_kg_source", "seat_height_mm_source", "tank_liter_source",
        "price_vnd", "price_status", "price_vnd_source",
        "price_vnd_estimate", "price_estimate_basis", "estimate_is_weak",
        "price_is_odd",
        "power_to_weight", "price_per_cc", "price_band", "is_big_displacement",
        "spec_source", "spec_source_market", "spec_is_foreign",
        "source_url_crawl", "source_url_pdf", "pdf_notes",
        "match_status", "is_recommendable", "needs_review",
        "flag_price", "flag_torque", "flag_range", "scraped_at",
        "model_status", "segment_main", "price_vnd_url", "backfilled_fields",
        "is_superseded", "superseded_by",
        "image_url", "image_source_url",   # official product image (scraper crawl_images.py, sql/10)
    ]
    missing = [c for c in model_cols if c not in df.columns]
    assert not missing, f"thiếu cột: {missing}"
    out = df[model_cols].copy()

    # Model year from the user's register (user decision 2026-10-30: its years are the
    # reference). Applied to the exported table only, after the keys are built and while the
    # price history below still uses the crawled years, so a register year never changes a
    # model_key, a link or a price series. It overrides a year taken from the crawl.
    if REGISTER.exists():
        reg = pd.read_csv(REGISTER).dropna(subset=["register_year"])
        years = reg.set_index("model_key")["register_year"].astype("Int64")
        unknown = sorted(set(years.index) - set(out["model_key"]))
        assert not unknown, f"{REGISTER.name}: keys not in the catalogue {unknown[:5]}"
        hit = out["model_key"].isin(years.index)
        new = out.loc[hit, "model_key"].map(years)
        changed = int((out.loc[hit, "model_year"].astype("Int64").fillna(-1) != new.fillna(-1)).sum())
        out.loc[hit, "model_year"] = new.values
        out["model_year"] = out["model_year"].astype("Int64")
        print(f"  [year] {int(hit.sum())} model years from the register ({changed} changed); "
              f"{int(out['model_year'].isna().sum())} models without a year")

    # Images chosen by hand (user decisions 2026-11-01): they fill a model the crawl found no image
    # for, or replace a crawled one. Official and dealer images are linked where they are; an image
    # from anywhere else (allowed for images only, since the official pages of older models are
    # taken down) or from a site that refuses outside requests is served from a copy in
    # frontend/public/bike-images/. image_source_url always names where the image came from.
    if MANUAL_IMAGES.exists():
        man = pd.read_csv(MANUAL_IMAGES, keep_default_na=False).set_index("model_key")
        unknown = sorted(set(man.index) - set(out["model_key"]))
        assert not unknown, f"{MANUAL_IMAGES.name}: keys not in the catalogue {unknown[:5]}"
        assert man["source_type"].isin({"oem_vn", "dealer_vn", "oem_foreign", "third_party"}).all(), \
            "unknown source_type"
        local = man["local_copy"].ne("")
        missing_files = [f for f in man.loc[local, "local_copy"] if not (LOCAL_IMAGES / f).exists()]
        assert not missing_files, f"local copies not found in {LOCAL_IMAGES}: {missing_files}"
        assert not (man["source_type"].eq("third_party") & ~local).any(), "a third-party image needs a local copy"
        shown = man["image_url"].where(~local, "/bike-images/" + man["local_copy"])
        page = man["image_page_url"].where(man["image_page_url"].ne(""), man["image_url"])
        hit = out["model_key"].isin(man.index)
        filled = int((hit & out["image_url"].isna()).sum())
        keys = out.loc[hit, "model_key"]
        out.loc[hit, "image_url"] = keys.map(shown).values
        out.loc[hit, "image_source_url"] = keys.map(page).values
        print(f"  [image] {int(hit.sum())} images chosen by hand ({filled} filled, "
              f"{int(hit.sum()) - filled} replaced, {int(local.sum())} served from a local copy)")

    # Standard equipment from the user's register: yes (listed) / no (optional or "No") / ns (the
    # register does not mention it; never read as no). A model the register does not describe
    # gets nulls, not ns, and equipment_source tells the two apart.
    if EQUIPMENT.exists():
        eq = pd.read_csv(EQUIPMENT).set_index("model_key")
        unknown = sorted(set(eq.index) - set(out["model_key"]))
        assert not unknown, f"{EQUIPMENT.name}: keys not in the catalogue {unknown[:5]}"
        assert eq[EQUIP_FLAGS].isin(["yes", "no", "ns"]).all().all(), "equipment flags must be yes / no / ns"
        keys = out["model_key"]
        for f in EQUIP_FLAGS:
            out[f"equip_{f}"] = keys.map(eq[f]).values
        out["equipment_list"] = keys.map(eq["equipment_list"]).values
        out["equipment_source"] = np.where(keys.isin(eq.index), "register", None)
        print(f"  [equipment] {int(keys.isin(eq.index).sum())} models with register equipment, "
              f"{int((~keys.isin(eq.index)).sum())} without")
    out.to_csv(OUT_MODELS, index=False)
 
    hist = build_price_history(df)
    hist.to_csv(OUT_HISTORY, index=False)
 
    pd.DataFrame(issues).to_csv(OUT_ISSUES, index=False)
 
    print(f"\n>>> {OUT_MODELS.name}: {len(out)} dòng x {len(out.columns)} cột")
    print(f">>> {OUT_HISTORY.name}: {len(hist)} dòng")
    print(f">>> {OUT_ISSUES.name}: {len(issues)} vấn đề")
    return 0
 
 
if __name__ == "__main__":
    sys.exit(main())