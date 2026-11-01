"""Cross-check the crawled specifications against the hand-saved official spec sheets.

data/specs/*.pdf are spec pages copied by hand from each brand's official Vietnamese site
(May 2026). They are NOT a data source for the platform: this script only measures how well the
crawl (data/processed/models_ready.csv) agrees with them, field by field.

Prices in the PDFs are ignored on purpose: some were taken from third-party launch coverage,
and a VN price must come from an official or dealer page (CLAUDE.md section 6).

Outputs:
  data/processed/spec_crosscheck.csv   one row per (PDF model, DB model, field)
  notebooks/spec_crosscheck.md         summary for the report

Usage: venv/Scripts/python scripts/pipeline/crosscheck_specs.py
"""
from __future__ import annotations

import re
import sys
import unicodedata
from pathlib import Path

import pandas as pd
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[2]
SPECS_DIR = ROOT / "data" / "specs"
MODELS_CSV = ROOT / "data" / "processed" / "models_ready.csv"
OUT_CSV = ROOT / "data" / "processed" / "spec_crosscheck.csv"
OUT_MD = ROOT / "notebooks" / "spec_crosscheck.md"

PDF_BRAND = {
    "Aprilia": "aprilia", "BMW Motorrad": "bmw", "CFMOTO": "cfmoto", "Ducati": "ducati",
    "Harley Davidson": "harley_davidson", "Honda": "honda", "Kawasaki": "kawasaki",
    "Moto Guzzi": "moto_guzzi", "Royal Enfield": "royal_enfield", "Triumph": "triumph",
    "Yamaha": "yamaha",
}

# PDF name -> DB name, both normalised with norm_name(), where the two spell a model differently.
# Only the same model under another spelling; a different trim (Ninja H2 vs H2 Carbon, Z1100 vs
# Z1100 SE, Panigale V2 vs V2 S, Rebel 1100 DCT) is left unmatched.
ALIASES = {
    "aprilia": {"tuonov4factory1100": "tuonov4factory", "tuonov41100": "tuonov4",
                "rsv41100": "rsv4base", "rsv41100factory": "rsv4factory"},
    "bmw": {"r1300gsa": "r1300gsadventure"},
    "ducati": {"monster": "monster937", "supersport950s": "newsupersport950s"},
    "honda": {"africatwinsport": "africatwinbanadventuresports"},
    "kawasaki": {"eliminator": "eliminator500"},
    "moto_guzzi": {"v100mandello": "v100"},
    "royal_enfield": {"himalayan450": "newhimalayan450"},
    "triumph": {"scambler400x": "scrambler400x"},   # typo in the PDF header
    "yamaha": {"r9": "yzfr9", "mt07": "mt07"},
}
NAME_NOISE = ["aprilia", "cfmoto", "moto guzzi", "qjmotor", "brixton", "benda", "voge",
              "e-clutch", "ban tieu chuan"]

NUM = r"\d+(?:[.,]\d+)*"
# label regex, value regex (searched in the text that follows the label), tolerance
FIELDS = {
    # a bare number right after the label also counts ("Dung tich 1200")
    "displacement_cc": (r"displacement|dung tich(?: xi lanh| dong co)?\b(?! binh)|engine capacity",
                        rf"^\W*\(?(?:cc\)?\W*)?({NUM})(?=\s*(?:cc|cm3|cm³|\s|$))|({NUM})\s*(?:cc|cm3|cm³)", 0.01),
    "horsepower_hp": (r"maximum power|max(?:imum)? output|horsepower|cong suat(?: cuc dai| toi da)?|\bpower\b",
                      None, 0.03),
    "torque_nm": (r"maximum torque|engine torque|\btorque\b|mo-?men xoan(?: cuc dai| toi da)?",
                  rf"({NUM})\s*n\s*[.•·\-]?\s*m\b", 0.03),
    "weight_kg": (r"curb mass|kerb weight|wet weight|weight,? in running order|unladen weight|"
                  r"dry weight|trong luong|khoi luong|\bweight\b|wet volume",
                  rf"({NUM})\s*kg\b", 0.02),
    # "820 - 840 mm" (adjustable seat) gives both ends
    "seat_height_mm": (r"seat height|saddle height|chieu cao yen",
                       rf"({NUM})(?:\s*[-–]\s*({NUM}))?\s*mm\b", 0.01),
    "tank_liter": (r"fuel tank capacity|fuel capacity|usable tank volume|tank capacity|"
                   r"dung tich binh (?:xang|nhien lieu)|binh xang",
                   rf"({NUM})\s*(?:l|lit|litre|liter|lít)\b(?!\s*/)", 0.03),
}
WINDOW = 90   # characters after a label in which its value must appear


def strip_accents(s: str) -> str:
    s = unicodedata.normalize("NFD", s.replace("đ", "d").replace("Đ", "D"))
    return "".join(c for c in s if unicodedata.category(c) != "Mn")


def norm_name(name: str) -> str:
    s = strip_accents(name).lower().replace("’", "'")
    s = re.sub(r"[™®]|\(\d{4}\)", " ", s)
    for noise in NAME_NOISE:
        s = s.replace(noise, " ")
    return re.sub(r"[^a-z0-9]", "", s)


def to_number(raw: str) -> float | None:
    """VN/EN number: '1.084' or '1,084' (thousands) = 1084, '16,5' = 16.5, '1,474' = 1474."""
    s = raw.strip()
    if re.fullmatch(r"\d{1,3}([.,]\d{3})+", s):
        return float(re.sub(r"[.,]", "", s))
    try:
        return float(s.replace(",", "."))
    except ValueError:
        return None


def parse_power(windows: list[str]) -> float | None:
    """Published HP/PS wins over every label; kW is converted (x 1.341) only when no sheet line
    gives HP. Handles Triumph's "57.5/6100 kW/rpm" (power/rpm)."""
    for text in windows:
        m = re.search(rf"({NUM})\s*(?:hp|ps|bhp|ma luc)\b", text)
        if m:
            return to_number(m.group(1))
    for text in windows:
        m = re.search(rf"({NUM})(?:/{NUM})?\s*kw\b", text)
        if m:
            return round(to_number(m.group(1)) * 1.341, 1)
    return None


def weight_type(label: str, after: str) -> str:
    text = f"{label} {after[:25]}"
    if re.search(r"dry|\bkho\b", text):
        return "dry"
    if re.search(r"wet|curb|kerb|running order|road ready|\buot\b|ready", text):
        return "wet"
    return "unspecified"


def read_pdf_models(pdf: Path) -> list[dict]:
    text = "\n".join(page.extract_text() or "" for page in PdfReader(pdf).pages)
    lines = [l.strip() for l in text.splitlines()]
    # A header is "<name> (<year>) – <segment> – <price>VND"; a wrapped header puts the price
    # alone on the next line. The price is discarded (see module docstring).
    headers = []
    for i, line in enumerate(lines):
        if re.search(r"\s[–-]\s", line) and (re.search(r"VND\s*$", line)
                                             or (i + 1 < len(lines) and re.fullmatch(r"[\d.]+VND", lines[i + 1]))):
            headers.append(i)
    models = []
    for n, start in enumerate(headers):
        end = headers[n + 1] if n + 1 < len(headers) else len(lines)
        head = lines[start]
        name = re.split(r"\s[–-]\s", head)[0]
        year = re.search(r"\((\d{4})\)", name)
        body = strip_accents(" ".join(lines[start + 1:end])).lower()
        models.append({"pdf_name": re.sub(r"\s*\(\d{4}\)", "", name).replace("™", "").replace("®", "").strip(),
                       "pdf_year": int(year.group(1)) if year else None,
                       "specs": parse_specs(body)})
    return models


def parse_specs(body: str) -> dict:
    """field -> list of (value, kind). Most fields keep the first value found; weight keeps one
    value per definition (dry / wet / unspecified) and seat height every option (standard and
    low seat), so the crawl is compared with the matching figure."""
    specs = {}
    for field, (label_re, value_re, _) in FIELDS.items():
        hits = list(re.finditer(label_re, body))
        if field == "horsepower_hp":
            value = parse_power([body[m.end():m.end() + WINDOW] for m in hits])
            if value:
                specs[field] = [(value, None)]
            continue
        found = []
        for m in hits:
            window = body[m.end():m.end() + WINDOW]
            values = list(re.finditer(value_re, window))
            if field == "seat_height_mm":
                found += [(to_number(g), None) for v in values for g in v.groups() if g]
            elif values:
                v = values[0]
                kind = weight_type(m.group(0), window[v.end():]) if field == "weight_kg" else None
                found.append((to_number(next(g for g in v.groups() if g)), kind))
                if field != "weight_kg":
                    break
        found = [(v, k) for v, k in found if v]
        if field == "weight_kg":   # first value of each definition
            found = list({k: (v, k) for v, k in reversed(found)}.values())[::-1]
        if found:
            specs[field] = found
    return specs


def compare(field: str, crawl: float, crawl_wtype, found: list, tol: float):
    """-> (sheet value used, its kind, status: match / mismatch / different_definition)"""
    def status(v):
        return "match" if abs(crawl - v) <= tol * max(abs(v), 1) else "mismatch"
    if field == "weight_kg":
        want = {"wet": "wet", "kerb": "wet", "dry": "dry"}.get(crawl_wtype)
        same = [(v, k) for v, k in found if k == want] if want else []
        if same:
            v, k = same[0]
            return v, k, status(v)
        for v, k in found:   # any figure that agrees
            if status(v) == "match":
                return v, k, "match"
        v, k = found[0]
        # crawl is wet and the sheet gives only dry (or the reverse): not comparable
        if want and k in ("wet", "dry") and k != want:
            return v, k, "different_definition"
        return v, k, "mismatch"
    if field == "seat_height_mm":
        for v, _ in found:
            if status(v) == "match":
                return v, None, "match"
    v, k = found[0]
    return v, k, status(v)


def match(brand: str, pdf_name: str, pdf_year, db: pd.DataFrame) -> list[str]:
    key = norm_name(pdf_name)
    key = ALIASES.get(brand, {}).get(key, key)
    cands = db[(db["brand"] == brand) & (db["_norm"] == key)]
    if len(cands) > 1 and pdf_year is not None:
        same_year = cands[cands["model_year"] == pdf_year]
        if len(same_year):
            cands = same_year
    return cands["model_key"].tolist()


def main() -> None:
    db = pd.read_csv(MODELS_CSV)
    # A sheet describes the bikes of the site it was saved from. The Ducati sheets were saved
    # from ducativietnam.com in May 2026; since 2026-10-30 Ducati is crawled from
    # ducatiasiapacific.com/vietnam, whose models are newer generations under the same names
    # (890 cc Multistrada V2 S against the sheet's 937 cc), so only the rows crawled from the old
    # site are compared with those sheets.
    old_ducati = db["source_url_crawl"].fillna("").str.contains("ducativietnam.com", regex=False)
    db = db[(db["brand"] != "ducati") | old_ducati].copy()
    db["_norm"] = db["model_name"].map(norm_name)
    rows, unmatched, seen = [], [], set()
    for pdf in sorted(SPECS_DIR.glob("*.pdf")):
        brand = PDF_BRAND[pdf.stem.replace(" Motorcycles", "")]
        for m in read_pdf_models(pdf):
            keys = match(brand, m["pdf_name"], m["pdf_year"], db)
            if not keys:
                unmatched.append((brand, m["pdf_name"]))
                continue
            for key in keys:
                if key in seen:   # the same model listed twice in a PDF: compare once
                    continue
                seen.add(key)
                rec = db.loc[db["model_key"] == key].iloc[0]
                for field, (_, _, tol) in FIELDS.items():
                    crawl, found = rec[field], m["specs"].get(field)
                    sheet = kind = None
                    if pd.isna(crawl) and not found:
                        status = "both_missing"
                    elif not found:
                        status = "pdf_missing"
                    elif pd.isna(crawl):
                        status, (sheet, kind) = "crawl_missing", found[0]
                    else:
                        sheet, kind, status = compare(field, crawl, rec["weight_type"], found, tol)
                    rows.append({"brand": brand, "model_key": key, "pdf_name": m["pdf_name"],
                                 "ambiguous_year": len(keys) > 1, "field": field,
                                 "crawl_value": crawl, "pdf_value": sheet,
                                 "diff_pct": (round(100 * (crawl - sheet) / sheet, 1)
                                              if sheet is not None and not pd.isna(crawl) else None),
                                 "crawl_source": rec[f"{field}_source"],
                                 "crawl_weight_type": rec["weight_type"] if field == "weight_kg" else None,
                                 "pdf_weight_type": kind if field == "weight_kg" else None,
                                 "status": status})
    out = pd.DataFrame(rows)
    OUT_CSV.parent.mkdir(parents=True, exist_ok=True)
    out.to_csv(OUT_CSV, index=False, encoding="utf-8-sig")
    write_summary(out, unmatched, db)
    print(f"Wrote {OUT_CSV.relative_to(ROOT)} ({len(out)} rows) and {OUT_MD.relative_to(ROOT)}")


def write_summary(out: pd.DataFrame, unmatched: list, db: pd.DataFrame) -> None:
    compared = out[out["status"].isin(["match", "mismatch"])]
    by_field = (compared.groupby("field")["status"].agg(n="size", match=lambda s: (s == "match").sum())
                .reindex(list(FIELDS)).fillna(0).astype(int).astype(object))
    by_field["agreement"] = (100 * by_field["match"] / by_field["n"].where(by_field["n"] > 0)).round(1)
    mism = compared[compared["status"] == "mismatch"].sort_values(["field", "brand", "model_key"])
    n_models = out["model_key"].nunique()
    total, ok = len(compared), int((compared["status"] == "match").sum())
    brands_db = set(db["brand"])
    brands_pdf = set(out["brand"])

    md = [
        "# Crawl vs hand-saved spec sheets",
        "",
        "*Generated by `scripts/pipeline/crosscheck_specs.py`; do not edit by hand.*",
        "",
        "The spec sheets in `data/specs/` were copied by hand from each brand's official Vietnamese",
        "site (May 2026). They are used only to check the crawled specifications, never as a data",
        "source. Their prices are ignored: some came from third-party launch coverage.",
        "",
        f"- PDF models matched to the catalogue: **{n_models}** of {len(db)} catalogue models",
        f"  ({len(brands_pdf)} of {len(brands_db)} brands; no sheet for: "
        f"{', '.join(sorted(brands_db - brands_pdf))}).",
        f"- PDF models with no catalogue counterpart (other trims, scooters, models not crawled): "
        f"{len(unmatched)}.",
        f"- Field values compared (both sides present): **{total}**; agreeing within tolerance: "
        f"**{ok} ({100 * ok / total:.1f}%)**.",
        f"- Weights not compared because the two sides use different definitions (crawl wet, sheet "
        f"dry only, or the reverse): {int((out['status'] == 'different_definition').sum())}.",
        "",
        "| Field | Tolerance | Compared | Agree | Agreement |",
        "|---|---|---|---|---|",
    ]
    for field, r in by_field.iterrows():
        md.append(f"| {field} | ±{FIELDS[field][2]:.0%} | {r['n']} | {r['match']} | "
                  f"{'' if pd.isna(r['agreement']) else f'{r.agreement:.1f}%'} |")
    by_src = (compared.groupby("crawl_source")["status"]
              .agg(n="size", match=lambda s: (s == "match").sum()).sort_values("n", ascending=False))
    md += ["", "By the page type the crawled value came from (`<field>_source`):", "",
           "| Crawl source | Compared | Agree | Agreement |", "|---|---|---|---|"]
    for src, r in by_src.iterrows():
        md.append(f"| {src} | {r['n']} | {r['match']} | {100 * r['match'] / r['n']:.1f}% |")
    md += ["", "Tolerances absorb rounding and PS-vs-hp (1 PS = 0.986 hp). Weight is compared with the",
           "sheet figure of the same definition (dry with dry, wet/kerb with wet) when both are known;",
           "seat height agrees if any listed seat option (standard or low) agrees.",
           "", f"## Mismatches ({len(mism)})", "",
           "| Brand | Model | Field | Crawl | Sheet | Diff | Weight type (crawl / sheet) |",
           "|---|---|---|---|---|---|---|"]
    for _, r in mism.iterrows():
        wt = (f"{r.crawl_weight_type} / {r.pdf_weight_type}" if r.field == "weight_kg" else "")
        mark = " †" if r.ambiguous_year else ""
        md.append(f"| {r.brand} | `{r.model_key}`{mark} | {r.field} | {r.crawl_value:g} | {r.pdf_value:g} | "
                  f"{r.diff_pct:+.1f}% | {wt} |")
    if mism["ambiguous_year"].any():
        md += ["", "† The sheet's model year matches none of the catalogue SKUs, so it was compared with",
               "every SKU of that name; a difference may be a generation change, not an error."]
    md += ["", "## PDF models not in the catalogue", "",
           ", ".join(f"{b}: {n}" for b, n in unmatched), ""]
    OUT_MD.write_text("\n".join(md), encoding="utf-8")


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    main()
