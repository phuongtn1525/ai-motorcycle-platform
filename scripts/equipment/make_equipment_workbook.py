"""Build the Excel entry workbook of the equipment pilot from the CSV template.

    venv/Scripts/python scripts/equipment/make_equipment_workbook.py

Reads data/equipment/pilot_equipment.csv and writes data/equipment/pilot_equipment.xlsx with:
  Entry   one row per model, flag cells restricted to yes / no / ns by a drop-down, the source
          page as a clickable link, header and identity columns frozen, priority-1 rows tinted
  Flags   the twelve flags with their definition and the words to look for (English and
          Vietnamese), copied from docs/equipment_pilot.md
  Rules   the coding rules in short

The workbook is the file to type into; scripts/equipment/equipment_pilot_check.py reads it when it exists
and falls back to the CSV otherwise. Re-running this script overwrites the workbook, so run it
only before data entry starts (or after merging entered values back into the CSV).
"""
from pathlib import Path

import pandas as pd
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

ROOT = Path(__file__).resolve().parents[2]
CSV = ROOT / "data" / "equipment" / "pilot_equipment.csv"
XLSX = ROOT / "data" / "equipment" / "pilot_equipment.xlsx"

FLAGS = [
    ("riding_modes", "Selectable engine or riding modes delivered as standard",
     "riding modes, Rain / Road / Sport, chế độ lái, chế độ vận hành"),
    ("traction_control", "Traction control of any kind",
     "traction control, TC, DTC, ASC, HSTC, kiểm soát lực kéo, chống trượt bánh"),
    ("cornering_abs", "Lean-sensitive ABS or traction control through an IMU",
     "cornering ABS, ABS Pro, IMU, 6-axis, ABS vào cua, ABS góc nghiêng"),
    ("quickshifter", "Quickshifter, up only or up and down",
     "quickshifter, Quick Shift, DQS, Shift Assist Pro, sang số nhanh, chuyển số không cần côn"),
    ("cruise_control", "Cruise control, mechanical or electronic",
     "cruise control, ga tự động, kiểm soát hành trình"),
    ("tft_display", "A colour TFT instrument screen (an LCD counts as no)",
     "TFT, màn hình TFT, màn hình màu"),
    ("connectivity", "Phone pairing: Bluetooth app or navigation on the screen",
     "Bluetooth, connectivity, app, navigation, Honda RoadSync, My Triumph, BMW Connectivity, kết nối điện thoại"),
    ("electronic_suspension", "Semi-active or electronically adjusted suspension",
     "semi-active, electronic suspension, Dynamic ESA, DDS, Skyhook, Showa EERA, phuộc điện tử, treo điện tử"),
    ("heated_grips", "Heated grips",
     "heated grips, tay nắm sưởi, sưởi tay"),
    ("keyless", "Keyless ignition",
     "keyless, Smart Key, khóa thông minh, khởi động không cần chìa"),
    ("luggage_included", "Panniers or a top case delivered with the bike at the listed price",
     "panniers, top case, luggage, thùng, cốp, va li, túi hông"),
    ("tpms", "Tyre pressure monitoring",
     "TPMS, tyre pressure, RDC, áp suất lốp"),
]
RULES = [
    ("yes", "The official page (column equipment_source_url) or the brand's VN spec sheet in data/specs states the item as standard equipment."),
    ("no", "The item is listed as optional, as an accessory, or only on a higher trim; or the page has a full equipment table (BMW, Ducati) that omits it. Write 'optional' in notes when that is the case."),
    ("ns", "The page says nothing about the item. This is the honest value for most Honda and Yamaha pages. ns is never read as no."),
    ("checked_on", "Fill the date (YYYY-MM-DD) when the row is finished; the checker ignores rows without it."),
    ("notes", "Anything worth remembering: 'optional', 'spec sheet' (when the PDF was used), a quote from the page."),
    ("price_m, price_residual_pct", "Copied from the database on 2026-10-14 for orientation only; do not edit."),
]

HEADER_FILL = PatternFill("solid", fgColor="E2DED5")
P1_FILL = PatternFill("solid", fgColor="F3F1EC")
FLAG_FILL = PatternFill("solid", fgColor="FFFFFF")


def main() -> None:
    df = pd.read_csv(CSV, dtype=str, keep_default_na=False)
    wb = Workbook()

    # ---- Entry
    ws = wb.active
    ws.title = "Entry"
    cols = list(df.columns)
    ws.append(cols)
    for c in ws[1]:
        c.font = Font(bold=True)
        c.fill = HEADER_FILL
        c.alignment = Alignment(wrap_text=True, vertical="top")
    url_col = cols.index("equipment_source_url") + 1
    flag_cols = [cols.index(f) + 1 for f, _, _ in FLAGS]
    for r, row in enumerate(df.itertuples(index=False), start=2):
        ws.append(list(row))
        if row.priority == "1":
            for c in range(1, len(cols) + 1):
                ws.cell(r, c).fill = P1_FILL
        link = ws.cell(r, url_col)
        if link.value:
            link.hyperlink = link.value
            link.font = Font(color="A63A1F", underline="single")
        for c in flag_cols:
            ws.cell(r, c).fill = FLAG_FILL
    dv = DataValidation(type="list", formula1='"yes,no,ns"', allow_blank=True, showErrorMessage=True,
                        errorTitle="Flag value", error="Use yes, no or ns (not stated).")
    ws.add_data_validation(dv)
    for c in flag_cols:
        dv.add(f"{get_column_letter(c)}2:{get_column_letter(c)}{len(df) + 1}")
    widths = {"priority": 8, "twin_group": 9, "family_id": 9, "model_key": 34, "brand": 12, "model_name": 30,
              "model_year": 8, "segment": 12, "price_m": 9, "price_residual_pct": 10, "displacement_cc": 10,
              "horsepower_hp": 10, "equipment_source_url": 48, "checked_on": 12, "notes": 40}
    for i, name in enumerate(cols, start=1):
        ws.column_dimensions[get_column_letter(i)].width = widths.get(name, 13)
    ws.freeze_panes = ws.cell(2, cols.index("model_name") + 2)   # header row + identity columns stay put
    ws.auto_filter.ref = ws.dimensions

    # ---- Flags
    wf = wb.create_sheet("Flags")
    wf.append(["flag", "yes when the official page states, as standard …", "words to look for (EN / VI)"])
    for c in wf[1]:
        c.font = Font(bold=True)
        c.fill = HEADER_FILL
    for row in FLAGS:
        wf.append(list(row))
    for col, w in zip("ABC", (24, 60, 80)):
        wf.column_dimensions[col].width = w
    for row in wf.iter_rows(min_row=2):
        for c in row:
            c.alignment = Alignment(wrap_text=True, vertical="top")

    # ---- Rules
    wr = wb.create_sheet("Rules")
    wr.append(["value / column", "rule"])
    for c in wr[1]:
        c.font = Font(bold=True)
        c.fill = HEADER_FILL
    for row in RULES:
        wr.append(list(row))
    wr.column_dimensions["A"].width = 26
    wr.column_dimensions["B"].width = 110
    for row in wr.iter_rows(min_row=2):
        for c in row:
            c.alignment = Alignment(wrap_text=True, vertical="top")
    wr.append([])
    wr.append(["", "Full definitions and the decision rule: docs/equipment_pilot.md. Check progress and results: "
                   "venv/Scripts/python scripts/equipment/equipment_pilot_check.py"])

    wb.save(XLSX)
    print(f"wrote {XLSX.relative_to(ROOT)}: {len(df)} rows, {len(FLAGS)} flags")


if __name__ == "__main__":
    main()
