"""Standard equipment from the user's register -> data/specs/equipment_register.csv

    venv/Scripts/python scripts/pipeline/extract_equipment.py

`data/specs/All Brand Model.docx` lists, under each model heading, the model's specifications
and its equipment ("TRANG BỊ & TIỆN NGHI", with the electronics grouped under "ADVANCED
ELECTRONIC SUITE"). User decisions of 2026-11-01:
- the register is the source of EQUIPMENT only; specifications keep coming from the crawl;
- every item the register lists is standard equipment (the electronics heading is only a
  grouping, not a higher trim);
- the country of manufacture is not collected.

Each flag is tri-state, as in the equipment pilot (docs/equipment_pilot.md):
- `yes`  the register lists the item for that model;
- `no`   the register lists it as optional ("Tùy chọn") or answers "No" / "Không";
- `ns`   the register does not mention it. **`ns` is never read as `no`**: brands are described
  in very different detail (Ducati and BMW list every electronic aid, Honda pages rarely do).
A model with no register entry gets no row (null in the database, not `ns`).

Equipment lines are read from the equipment sections only. Three flags also read the brake and
suspension lines of the specification sections, for the maker of the part or an electronic
damper, never for a number: `brembo` (any Brembo brake part), `ohlins_suspension` (Öhlins
fork or shock; an Öhlins steering damper alone does not count), `electronic_suspension`.

Outputs:
- data/specs/equipment_register.csv  one row per matched model: the flags, the number of
  equipment lines (`equipment_items`) and the lines themselves (`equipment_list`, " | "-joined);
- data/specs/equipment_evidence.csv  one row per (model, flag, line) that set a flag, so every
  `yes` / `no` can be traced to the register text.
Models are matched to model_key through data/specs/model_year_register.csv (written by
extract_model_years.py from the same headings), so run that script first after editing the docx.
"""
from __future__ import annotations

import re
import sys
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
DOCX = ROOT / "data" / "specs" / "All Brand Model.docx"
REGISTER_CSV = ROOT / "data" / "specs" / "model_year_register.csv"
OUT_CSV = ROOT / "data" / "specs" / "equipment_register.csv"
EVIDENCE_CSV = ROOT / "data" / "specs" / "equipment_evidence.csv"

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
EQUIPMENT_SECTIONS = ("TRANG BỊ", "ADVANCED ELECTRONIC SUITE")
PART_LINE = re.compile(r"^(hệ thống )?(phanh|giảm xóc|phuộc|treo|brake|suspension)", re.I)

# flag -> (pattern on the lower-cased line, where to look)
#   "line":  anywhere in an equipment line;  "label": only before the first ":" of an equipment
#   line (the value may name the item in passing, e.g. a top case "with a smart lock");
#   "part":  equipment lines and the brake / suspension lines of the specification sections
FLAGS: dict[str, tuple[str, str]] = {
    "riding_modes": (r"chế độ lái|riding mode|ride mode|rider mode|power mode|chế độ công suất|"
                     r"chế độ vận hành|drive mode|ride control|\byrc\b", "line"),
    "traction_control": (r"traction|lực kéo|\bhstc\b|\bs?-?ktrc\b|\bdtc\b|\basc\b|\btcs\b|"
                         r"torque control|kiểm soát độ bám", "line"),
    "cornering_abs": (r"\bimu\b|cornering abs|abs pro|cornering management|\bkcmf\b|\bc-abs\b|"
                      r"abs[^:]*vào cua|vào cua[^:]*abs|lực kéo vào cua|abs góc cua", "line"),
    "quickshifter": (r"quick ?shift|sang số nhanh|chuyển số nhanh|shift assist|\bkqs\b|\bdqs\b|\bqss\b", "line"),
    "cruise_control": (r"cruise|ga tự động|kiểm soát hành trình", "line"),
    "tft_display": (r"\btft\b", "line"),
    "connectivity": (r"bluetooth|smartphone|connectivity|my triumph|roadsync|rideology|multimedia system|dms|"
                     r"y-connect|skyline|kết nối|dẫn đường|navigation|tripper|\bapp\b", "line"),
    "electronic_suspension": (r"\besa\b|bán chủ động|semi-?active|skyhook|\bdds\b|\beera\b|\bkads\b|"
                              r"smart ?ec|electronic suspension|điện tử[^:,]*(phuộc|giảm xóc|treo)|"
                              r"(phuộc|giảm xóc|treo)[^,]*điện tử", "part"),
    "heated_grips": (r"sưởi tay|heated grip", "line"),
    "keyless": (r"khóa thông minh|khoá thông minh|keyless|smart ?key|hands-free", "label"),
    "tpms": (r"\btpms\b|áp suất lốp|tyre pressure|tire pressure|\brdc\b", "line"),
    "luggage_included": (r"thùng hông|thùng hàng|thùng sau|cốp sau|thùng đồ|vali|pannier|top ?case|"
                         r"saddlebag|túi hông", "label"),
    "brembo": (r"brembo", "part"),
    "ohlins_suspension": (r"öhlins|ohlins", "part"),
}
# lines that name a flag's word but are about something else
EXCLUDE = {
    "cornering_abs": re.compile(r"^đèn"),                        # cornering lights
    "traction_control": re.compile(r"giảm xóc|öhlins"),           # "Öhlins Smart EC 2.0 (ASC)"
    "riding_modes": re.compile(r"^giảm xóc"),                     # "damping set by the riding mode"
    "ohlins_suspension": re.compile(r"giảm chấn lái"),            # an Öhlins steering damper only
    "electronic_suspension": re.compile(r"giảm chấn lái"),        # an electronic steering damper only
}
NEGATIVE_VALUE = re.compile(r"^\s*(no|không|tùy chọn|tuỳ chọn|optional|option)\b", re.I)
NEGATIVE_CLAUSE = re.compile(r"tùy chọn|tuỳ chọn|optional|không có", re.I)


def read_blocks(path: Path) -> list[dict]:
    """One block per model heading: brand, heading, [(section, line), ...]."""
    body = ET.fromstring(zipfile.ZipFile(path).read("word/document.xml")).find(W + "body")
    blocks, brand, section = [], None, None
    for p in body.iter(W + "p"):
        style = p.find(f"{W}pPr/{W}pStyle")
        style = style.get(W + "val") if style is not None else ""
        text = "".join(t.text or "" for t in p.iter(W + "t")).strip()
        if not text:
            continue
        if style == "Heading2":
            brand = text
        elif style == "Heading3":
            blocks.append({"brand": brand, "register_heading": text, "lines": []})
            section = None
        elif blocks:
            if text.isupper() and len(text) < 60:
                section = text
            else:
                blocks[-1]["lines"].append((section or "", text))
    return blocks


def judge(flag: str, line: str, match: re.Match) -> str:
    """`yes` unless the line marks the item optional or absent."""
    value = line.split(":", 1)[1] if ":" in line else ""
    if value and NEGATIVE_VALUE.match(value):
        return "no"
    # "TFT màu, module kết nối tùy chọn": only the clause holding the match counts
    start = max(line.rfind(",", 0, match.start()), line.rfind(";", 0, match.start())) + 1
    ends = [i for i in (line.find(",", match.end()), line.find(";", match.end())) if i != -1]
    clause = line[start:min(ends) if ends else len(line)]
    return "no" if NEGATIVE_CLAUSE.search(clause) else "yes"


def flags_for(lines: list[tuple[str, str]]) -> tuple[dict, list[dict], list[str]]:
    equipment = [l for s, l in lines if s.upper().startswith(EQUIPMENT_SECTIONS)]
    parts = [l for s, l in lines if not s.upper().startswith(EQUIPMENT_SECTIONS) and PART_LINE.match(l)]
    values, evidence = {}, []
    for flag, (pattern, scope) in FLAGS.items():
        found = []
        for line in equipment + (parts if scope == "part" else []):
            low = line.lower()
            target = low.split(":", 1)[0] if scope == "label" else low
            m = re.search(pattern, target)
            if not m or (flag in EXCLUDE and EXCLUDE[flag].search(low)):
                continue
            verdict = judge(flag, low, m) if scope != "label" else judge(flag, low, re.search(pattern, low))
            found.append(verdict)
            evidence.append({"flag": flag, "value": verdict, "line": line})
        values[flag] = "yes" if "yes" in found else ("no" if found else "ns")
    return values, evidence, equipment


def main() -> int:
    blocks = read_blocks(DOCX)
    register = pd.read_csv(REGISTER_CSV)
    key_of = dict(zip(register.register_heading, register.model_key))
    headings = [b["register_heading"] for b in blocks]
    dup = {h for h in headings if headings.count(h) > 1}
    if dup:
        sys.exit(f"duplicate headings in the register, cannot match by heading: {sorted(dup)}")

    rows, evidence, unmatched = [], [], []
    for b in blocks:
        key = key_of.get(b["register_heading"])
        if key is None:
            unmatched.append(f"{b['brand']} | {b['register_heading']}")
            continue
        values, ev, equipment = flags_for(b["lines"])
        rows.append({"model_key": key, "register_heading": b["register_heading"], **values,
                     "equipment_items": len(equipment), "equipment_list": " | ".join(equipment)})
        evidence += [{"model_key": key, **e} for e in ev]

    out = pd.DataFrame(rows).sort_values("model_key")
    out.to_csv(OUT_CSV, index=False, encoding="utf-8")
    pd.DataFrame(evidence).sort_values(["model_key", "flag"]).to_csv(EVIDENCE_CSV, index=False, encoding="utf-8")

    sys.stdout.reconfigure(encoding="utf-8")
    print(f"{len(out)} models written to {OUT_CSV.relative_to(ROOT)}; "
          f"{len(evidence)} evidence lines to {EVIDENCE_CSV.relative_to(ROOT)}")
    for u in unmatched:
        print("register heading without a model_key:", u)
    counts = pd.DataFrame({f: out[f].value_counts() for f in FLAGS}).fillna(0).astype(int).T
    print("\nflag counts (yes / no / ns):")
    print(counts.reindex(columns=["yes", "no", "ns"], fill_value=0).to_string())
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
