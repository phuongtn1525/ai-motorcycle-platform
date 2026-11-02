"""Cross-check the crawled specifications against the user's register.

`data/specs/All Brand Model.docx` is the user's register of the models each brand sells, with
a specification sheet and the standard equipment under each model heading. Since 2026-11-02 it
replaces the hand-saved PDF spec sheets of May 2026 as the reference for this check (user
decision). It is NOT a data source for specifications: this script only measures how well the
crawl (data/processed/models_ready.csv) agrees with it, field by field. The register supplies
model years and equipment only (extract_model_years.py, extract_equipment.py).

Register headings are matched to model_key through data/specs/model_year_register.csv, written
by extract_model_years.py from the same headings, so run that script first after editing the
docx. The register describes the model now on sale under each name, so an older row that shares
the name (a Ducati row of the old site) is not compared.

Outputs:
  data/processed/spec_crosscheck.csv   one row per (register model, field)
  notebooks/spec_crosscheck.md         summary for the report

Usage: venv/Scripts/python scripts/pipeline/crosscheck_specs.py
"""
from __future__ import annotations

import re
import sys
import unicodedata
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
DOCX = ROOT / "data" / "specs" / "All Brand Model.docx"
REGISTER_CSV = ROOT / "data" / "specs" / "model_year_register.csv"
MODELS_CSV = ROOT / "data" / "processed" / "models_ready.csv"
OUT_CSV = ROOT / "data" / "processed" / "spec_crosscheck.csv"
OUT_MD = ROOT / "notebooks" / "spec_crosscheck.md"

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
NUM = r"\d+(?:[.,]\d+)*"
# field -> (label regex on the accent-free, lower-case label, tolerance)
FIELDS = {
    "displacement_cc": (r"^dung tich(?! binh| thung)", 0.01),
    "horsepower_hp": (r"^cong suat", 0.03),
    "torque_nm": (r"^mo[- ]?men", 0.03),
    "weight_kg": (r"^(trong|khoi) luong", 0.02),
    "seat_height_mm": (r"^(chieu|do) cao yen", 0.01),
    "tank_liter": (r"^(dung tich )?binh (xang|nhien lieu)", 0.03),
}
VALUE = {
    "displacement_cc": rf"({NUM})\s*(?:cc|cm3|cm³)",
    "torque_nm": rf"({NUM})\s*nm\b",
    "weight_kg": rf"({NUM})\s*kg\b",
    "seat_height_mm": rf"({NUM})(?:\s*[-–]\s*({NUM}))?\s*mm\b",
    "tank_liter": rf"({NUM})\s*(?:l|lit|lít)\b",
}


def strip_accents(s: str) -> str:
    s = unicodedata.normalize("NFD", s.replace("đ", "d").replace("Đ", "D"))
    return "".join(c for c in s if unicodedata.category(c) != "Mn")


def to_number(raw: str) -> float | None:
    """VN number: '1.084' = 1084, '16,5' = 16.5."""
    s = raw.strip()
    if re.fullmatch(r"\d{1,3}([.,]\d{3})+", s):
        return float(re.sub(r"[.,]", "", s))
    try:
        return float(s.replace(",", "."))
    except ValueError:
        return None


def read_register(path: Path) -> dict[str, list[tuple[str, str]]]:
    """heading -> [(label, value), ...] of every 'label: value' line under it."""
    body = ET.fromstring(zipfile.ZipFile(path).read("word/document.xml")).find(W + "body")
    blocks, cur = {}, None
    for p in body.iter(W + "p"):
        style = p.find(f"{W}pPr/{W}pStyle")
        style = style.get(W + "val") if style is not None else ""
        text = "".join(t.text or "" for t in p.iter(W + "t")).strip()
        if style == "Heading3":
            cur = blocks.setdefault(text, [])
        elif cur is not None and ":" in text:
            label, value = text.split(":", 1)
            cur.append((strip_accents(label.strip()).lower(), value.strip()))
    return blocks


def weight_type(label: str) -> str:
    if re.search(r"khong xang|no fuel|without fuel", label):   # Ducati: "ướt (không xăng)"
        return "wet_no_fuel"
    if re.search(r"\bkho\b|dry", label):
        return "dry"
    if re.search(r"\but\b|uot|wet|xang|running|ready|van hanh", label):   # "90% xăng" = fuelled
        return "wet"
    return "unspecified"


def parse_specs(lines: list[tuple[str, str]]) -> dict:
    """field -> list of (value, kind). Weight keeps one value per definition (dry / wet /
    unspecified) and seat height every option (standard and low seat), so the crawl is compared
    with the matching figure."""
    specs = {}
    for field, (label_re, _) in FIELDS.items():
        found = []
        for label, value in lines:
            if not re.search(label_re, label):
                continue
            low = value.lower()
            if field == "horsepower_hp":
                # published HP / PS wins; kW is converted only when the line gives nothing else
                m = re.search(rf"({NUM})\s*(?:hp|ps|bhp|mã lực)\b", low)
                if m:
                    found.append((to_number(m.group(1)), None))
                else:
                    m = re.search(rf"({NUM})\s*kw\b", low)
                    if m:
                        found.append((round(to_number(m.group(1)) * 1.341, 1), None))
            elif field == "seat_height_mm":
                found += [(to_number(g), None) for v in re.finditer(VALUE[field], low) for g in v.groups() if g]
            else:
                m = re.search(VALUE[field], low)
                if m:
                    found.append((to_number(m.group(1)), weight_type(label) if field == "weight_kg" else None))
            if found and field not in ("weight_kg", "seat_height_mm"):
                break
        found = [(v, k) for v, k in found if v]
        if field == "weight_kg":   # first value of each definition
            found = list({k: (v, k) for v, k in reversed(found)}.values())[::-1]
        if found:
            specs[field] = found
    return specs


def compare(field: str, crawl: float, crawl_wtype, found: list, tol: float):
    """-> (register value used, its kind, status: match / mismatch / different_definition)"""
    def status(v):
        return "match" if abs(crawl - v) <= tol * max(abs(v), 1) else "mismatch"
    if field == "weight_kg":
        want = {"wet": "wet", "kerb": "wet", "dry": "dry", "wet_no_fuel": "wet_no_fuel"}.get(crawl_wtype)
        same = [(v, k) for v, k in found if k == want] if want else []
        if same:
            v, k = same[0]
            return v, k, status(v)
        for v, k in found:   # any figure that agrees
            if status(v) == "match":
                return v, k, "match"
        v, k = found[0]
        # crawl is wet and the register gives only dry (or the reverse): not comparable
        if want and k in ("wet", "dry", "wet_no_fuel") and k != want:
            return v, k, "different_definition"
        return v, k, "mismatch"
    if field == "seat_height_mm":
        for v, _ in found:
            if status(v) == "match":
                return v, None, "match"
    v, k = found[0]
    return v, k, status(v)


def main() -> None:
    db = pd.read_csv(MODELS_CSV).set_index("model_key")
    register = pd.read_csv(REGISTER_CSV)
    blocks = read_register(DOCX)
    rows = []
    for key, heading in zip(register.model_key, register.register_heading):
        if key not in db.index:
            continue
        rec = db.loc[key]
        specs = parse_specs(blocks[heading])
        for field, (_, tol) in FIELDS.items():
            crawl, found = rec[field], specs.get(field)
            value = kind = None
            if pd.isna(crawl) and not found:
                status = "both_missing"
            elif not found:
                status = "register_missing"
            elif pd.isna(crawl):
                status, (value, kind) = "crawl_missing", found[0]
            else:
                value, kind, status = compare(field, crawl, rec["weight_type"], found, tol)
            rows.append({"brand": rec["brand"], "model_key": key, "register_heading": heading,
                         "field": field, "crawl_value": crawl, "register_value": value,
                         "diff_pct": (round(100 * (crawl - value) / value, 1)
                                      if value is not None and not pd.isna(crawl) else None),
                         "crawl_source": rec[f"{field}_source"],
                         "crawl_weight_type": rec["weight_type"] if field == "weight_kg" else None,
                         "register_weight_type": kind if field == "weight_kg" else None,
                         "status": status})
    out = pd.DataFrame(rows)
    OUT_CSV.parent.mkdir(parents=True, exist_ok=True)
    out.to_csv(OUT_CSV, index=False, encoding="utf-8-sig")
    write_summary(out, db, register)
    print(f"Wrote {OUT_CSV.relative_to(ROOT)} ({len(out)} rows) and {OUT_MD.relative_to(ROOT)}")


def write_summary(out: pd.DataFrame, db: pd.DataFrame, register: pd.DataFrame) -> None:
    compared = out[out["status"].isin(["match", "mismatch"])]
    by_field = (compared.groupby("field")["status"].agg(n="size", match=lambda s: (s == "match").sum())
                .reindex(list(FIELDS)).fillna(0).astype(int).astype(object))
    by_field["agreement"] = (100 * by_field["match"] / by_field["n"].where(by_field["n"] > 0)).round(1)
    mism = compared[compared["status"] == "mismatch"].sort_values(["field", "brand", "model_key"])
    n_models = out["model_key"].nunique()
    total, ok = len(compared), int((compared["status"] == "match").sum())
    not_in_register = sorted(set(db.index[db["is_big_displacement"] & ~db["is_superseded"]]) - set(out["model_key"]))

    md = [
        "# Crawl vs the user's register",
        "",
        "*Generated by `scripts/pipeline/crosscheck_specs.py`; do not edit by hand.*",
        "",
        "`data/specs/All Brand Model.docx` is the user's register of current models, with a",
        "specification sheet per model. It is used only to check the crawled specifications, never",
        "as a source of them (it supplies model years and equipment). Since 2026-11-02 it replaces",
        "the PDF spec sheets saved in May 2026 as the reference for this check.",
        "",
        f"- Register models matched to the catalogue: **{n_models}** of {len(db)} catalogue models.",
        f"- Market models (>= 200 cc, not superseded) the register does not describe: {len(not_in_register)}"
        + (f" ({', '.join(not_in_register)})" if not_in_register else "") + ".",
        f"- Field values compared (both sides present): **{total}**; agreeing within tolerance: "
        f"**{ok} ({100 * ok / total:.1f}%)**.",
        f"- Weights not compared because the two sides use different definitions (crawl wet, register "
        f"dry only, or the reverse): {int((out['status'] == 'different_definition').sum())}.",
        "",
        "| Field | Tolerance | Compared | Agree | Agreement |",
        "|---|---|---|---|---|",
    ]
    for field, r in by_field.iterrows():
        md.append(f"| {field} | ±{FIELDS[field][1]:.0%} | {r['n']} | {r['match']} | "
                  f"{'' if pd.isna(r['agreement']) else f'{r.agreement:.1f}%'} |")
    by_src = (compared.groupby("crawl_source")["status"]
              .agg(n="size", match=lambda s: (s == "match").sum()).sort_values("n", ascending=False))
    md += ["", "By the page type the crawled value came from (`<field>_source`):", "",
           "| Crawl source | Compared | Agree | Agreement |", "|---|---|---|---|"]
    for src, r in by_src.iterrows():
        md.append(f"| {src} | {r['n']} | {r['match']} | {100 * r['match'] / r['n']:.1f}% |")
    md += ["", "Tolerances absorb rounding and PS-vs-hp (1 PS = 0.986 hp). Weight is compared with the",
           "register figure of the same definition (dry with dry, wet/kerb with wet, wet without fuel",
           "with wet without fuel) when both are known;",
           "seat height agrees if any listed seat option (standard or low) agrees.",
           "", f"## Mismatches ({len(mism)})", "",
           "| Brand | Model | Field | Crawl | Register | Diff | Weight type (crawl / register) |",
           "|---|---|---|---|---|---|---|"]
    for _, r in mism.iterrows():
        wt = (f"{r.crawl_weight_type} / {r.register_weight_type}" if r.field == "weight_kg" else "")
        md.append(f"| {r.brand} | `{r.model_key}` | {r.field} | {r.crawl_value:g} | {r.register_value:g} | "
                  f"{r.diff_pct:+.1f}% | {wt} |")
    md.append("")
    OUT_MD.write_text("\n".join(md), encoding="utf-8")


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    main()
