"""Model years from the user's register of current models -> data/specs/model_year_register.csv

    venv/Scripts/python scripts/pipeline/extract_model_years.py

`data/specs/All Brand Model.docx` is the user's register of the models each brand sells, with
the model year of each (user decision 2026-10-30: its years are the reference). This script
reads its headings ("Tracer 9 GT 2026" under the brand heading "Yamaha"), matches each to one
model_key of `data/processed/models_ready.csv`, and writes the matches to a CSV that is
committed and reviewed. `prepare_for_db.py` then copies the year into `model_year`; model_key
itself is never changed, so price history, links and thumbnails keep working.

Matching, within one brand:
- names are compared without the brand, the year, "E-Clutch", "DCT", "Bản tiêu chuẩn" and
  punctuation; ALIASES covers the few names written differently in the register;
- one register entry and one model of that name: they match;
- several entries and as many models (an older model year listed next to its replacement):
  they are paired in order, the superseded model with the earlier year;
- one entry and several models (a Ducati name used by the old and the new Ducati site): the
  entry goes to the model on sale only, and the others are reported, not guessed.
Every match is checked against the engine size written in the register (2 % tolerance); a
mismatch is reported and the match dropped.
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
MODELS_CSV = ROOT / "data" / "processed" / "models_ready.csv"
OUT_CSV = ROOT / "data" / "specs" / "model_year_register.csv"

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
BRANDS = {"yamaha": "yamaha", "honda": "honda", "kawasaki": "kawasaki", "moto guzzi": "moto_guzzi",
          "aprilia": "aprilia", "bmw": "bmw", "royal enfield": "royal_enfield", "ducati": "ducati",
          "benda": "benda", "brixton": "brixton", "cfmoto": "cfmoto", "qj motor": "qj_motor",
          "voge": "voge", "triumph": "triumph", "harley davidson": "harley_davidson"}
# register name (normalised) -> catalogue name (normalised), per brand
ALIASES = {
    "aprilia": {"rsv4": "rsv4base"},
    "bmw": {"r1300gsa": "r1300gsadventure"},
    "yamaha": {"r9": "yzfr9"},
    "honda": {"cb1000hornetsp": "cb1000hornet"},   # numbers match the catalogue's CB1000 Hornet
    "cfmoto": {"450srr": "450sr"},                  # the 450SR S page (single-sided swingarm)
    "ducati": {"supersport950s": "newsupersport950s"},
    "royal_enfield": {"himalayan450": "newhimalayan450"},
}
BRAND_PREFIX = ("aprilia", "benda", "brixton", "cfmoto", "voge", "moto guzzi", "qjmotor")


def norm(name: str) -> str:
    s = unicodedata.normalize("NFKD", str(name)).encode("ascii", "ignore").decode().lower()
    s = re.sub(r"\b20\d\d\b", " ", s)
    s = re.sub(r"ban tieu chuan|ban adventure sports|e-clutch|e-cltuch|\(dct\)|\bdct\b", " ", s)
    s = s.replace("+", "plus")
    return re.sub(r"[^a-z0-9]+", "", s)


def catalogue_name(brand: str, name: str) -> str:
    for p in (brand.replace("_", " "),) + BRAND_PREFIX:
        name = re.sub(r"^" + p + r"\s+", "", name, flags=re.I)
    k = norm(name)
    if brand == "honda" and "adventure sports" in name.lower():
        k = "africatwinadventuresports"
    if brand == "yamaha" and k == "mt10newmodel":
        k = "mt10"
    return k


def read_register(path: Path) -> pd.DataFrame:
    """One row per model heading: brand, heading, year, displacement written in its block."""
    body = ET.fromstring(zipfile.ZipFile(path).read("word/document.xml")).find(W + "body")
    rows, brand = [], None
    for p in body.iter(W + "p"):
        style = p.find(f"{W}pPr/{W}pStyle")
        style = style.get(W + "val") if style is not None else ""
        text = "".join(t.text or "" for t in p.iter(W + "t")).strip()
        if style == "Heading2":
            brand = BRANDS[text.lower()]
        elif style == "Heading3":
            year = re.search(r"\b(20\d\d)\b", text)
            rows.append({"brand": brand, "register_heading": text,
                         "register_year": int(year.group(1)) if year else None, "register_cc": None})
        elif rows and rows[-1]["register_cc"] is None:
            m = re.match(r"Dung tích[^:]*:\s*([\d.,]+)\s*cc", text, re.I)
            if m:
                rows[-1]["register_cc"] = float(m.group(1).replace(".", "").replace(",", "."))
    reg = pd.DataFrame(rows)
    reg["key"] = [ALIASES.get(b, {}).get(norm(h), norm(h)) for b, h in zip(reg.brand, reg.register_heading)]
    return reg


def main() -> int:
    reg = read_register(DOCX)
    cat = pd.read_csv(MODELS_CSV)
    cat["key"] = [catalogue_name(b, n) for b, n in zip(cat.brand, cat.model_name)]
    matches, notes = [], []
    for (brand, key), entries in reg.groupby(["brand", "key"]):
        models = cat[(cat.brand == brand) & (cat.key == key)]
        if models.empty:
            notes.append(f"register entry without a catalogue model: {brand} | {', '.join(entries.register_heading)}")
            continue
        if len(entries) == len(models):
            pairs = zip(entries.sort_values("register_year", na_position="first").itertuples(),
                        models.sort_values(["is_superseded", "model_status"], ascending=[False, True]).itertuples())
        elif len(entries) == 1:
            on_sale = models[(models.model_status == "continued") & ~models.is_superseded]
            if len(on_sale) != 1:
                notes.append(f"ambiguous: {brand} | {entries.register_heading.iloc[0]} -> {list(models.model_key)}")
                continue
            pairs = [(entries.iloc[0:1].itertuples().__next__(), on_sale.itertuples().__next__())]
            for k in models.model_key[models.model_key != on_sale.model_key.iloc[0]]:
                notes.append(f"same name, not given the year: {k} (register: {entries.register_heading.iloc[0]})")
        else:
            notes.append(f"count mismatch: {brand} | {list(entries.register_heading)} vs {list(models.model_key)}")
            continue
        for e, m in pairs:
            if e.register_cc and abs(e.register_cc - m.displacement_cc) > 0.02 * m.displacement_cc:
                notes.append(f"engine size differs, dropped: {m.model_key} {m.displacement_cc:g} cc "
                             f"vs register '{e.register_heading}' {e.register_cc:g} cc")
                continue
            matches.append({"model_key": m.model_key, "register_year": e.register_year,
                            "register_heading": e.register_heading,
                            "key_year": m.model_key.rsplit("--", 1)[-1]})
    out = pd.DataFrame(matches).sort_values("model_key")
    assert out.model_key.is_unique, "one model matched twice"
    out["register_year"] = out["register_year"].astype("Int64")
    out.to_csv(OUT_CSV, index=False, encoding="utf-8")

    no_year = out.register_year.isna().sum()
    print(f"Register: {len(reg)} headings. Matched {len(out)} catalogue models "
          f"({no_year} without a year in the register) -> {OUT_CSV.relative_to(ROOT)}")
    differ = out[out.key_year.ne("na") & out.register_year.notna()
                 & out.key_year.ne(out.register_year.astype("string"))]
    if len(differ):
        print(f"\nKey year differs from the register ({len(differ)}): the key stays, model_year follows the register")
        for r in differ.itertuples():
            print(f"  {r.model_key:42s} -> {r.register_year}  ({r.register_heading})")
    print(f"\nNotes ({len(notes)}):")
    for n in notes:
        print("  " + n)
    missing = cat[~cat.model_key.isin(out.model_key)]
    print(f"\nCatalogue models without a register year: {len(missing)}")
    for b, g in missing.groupby("brand"):
        print(f"  {b}: {', '.join(g.model_key)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
