"""Validate the hand-entered equipment pilot file and, once enough rows are done, test the idea.

    venv/Scripts/python scripts/equipment/equipment_pilot_check.py

Reads data/equipment/pilot_equipment.xlsx (sheet Entry, the file to type into) when it exists,
otherwise the CSV template next to it; see docs/equipment_pilot.md for the flags and the
coding rules. A row is finished when `checked_on` is filled; every flag of a finished row must
be yes / no / ns and the row must name its source. With 25 or more finished rows the script
reports the three checks of the pilot: equipment count against the valuation residual, price
gap against equipment gap inside sibling pairs, and how often each flag is "not stated".
"""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import pandas as pd
from scipy import stats

ROOT = Path(__file__).resolve().parents[2]
CSV = ROOT / "data" / "equipment" / "pilot_equipment.csv"
XLSX = ROOT / "data" / "equipment" / "pilot_equipment.xlsx"   # the entry workbook, read when it exists
FLAGS = ["riding_modes", "traction_control", "cornering_abs", "quickshifter", "cruise_control", "tft_display",
         "connectivity", "electronic_suspension", "heated_grips", "keyless", "luggage_included", "tpms"]
ALLOWED = {"yes", "no", "ns"}
MIN_ROWS = 25


def load() -> tuple[pd.DataFrame, Path]:
    """The workbook (sheet Entry) when it exists, else the CSV template. Every cell as text."""
    if XLSX.exists():
        df = pd.read_excel(XLSX, sheet_name="Entry", dtype=str).fillna("")
        return df, XLSX
    return pd.read_csv(CSV, dtype=str, keep_default_na=False), CSV


def main() -> int:
    df, source = load()
    df["checked_on"] = df["checked_on"].astype(str).str.replace(r" 00:00:00$", "", regex=True)
    df["price_m"] = pd.to_numeric(df["price_m"], errors="coerce")
    df["price_residual_pct"] = pd.to_numeric(df["price_residual_pct"], errors="coerce")
    done = df["checked_on"].str.strip() != ""
    errors = []
    for i, row in df[done].iterrows():
        bad = [f for f in FLAGS if row[f].strip().lower() not in ALLOWED]
        if bad:
            errors.append(f"{row.model_key}: flag(s) {', '.join(bad)} must be yes / no / ns")
        if not row["equipment_source_url"].strip():
            errors.append(f"{row.model_key}: no equipment_source_url")
        try:
            pd.Timestamp(row["checked_on"])
        except ValueError:
            errors.append(f"{row.model_key}: checked_on is not a date")
    for i, row in df[~done].iterrows():
        if any(row[f].strip() for f in FLAGS):
            errors.append(f"{row.model_key}: has flags but no checked_on date (unfinished row?)")

    shown = source.relative_to(ROOT) if source.is_relative_to(ROOT) else source
    print(f"{shown}: {len(df)} rows, {int(done.sum())} finished")
    print(df.assign(done=done).groupby("priority")["done"].agg(["size", "sum"]).rename(columns={"size": "rows", "sum": "finished"}).to_string())
    if errors:
        print(f"\n{len(errors)} problem(s):")
        for e in errors:
            print("  -", e)
        return 1
    if done.sum() < MIN_ROWS:
        print(f"\nFewer than {MIN_ROWS} finished rows: the checks below need more data.")
        return 0

    d = df[done].copy()
    for f in FLAGS:
        d[f] = d[f].str.strip().str.lower()
    d["n_yes"] = (d[FLAGS] == "yes").sum(axis=1)
    d["n_known"] = (d[FLAGS] != "ns").sum(axis=1)

    # 1. equipment count against the valuation residual
    p = d.dropna(subset=["price_residual_pct"])
    rho, pval = stats.spearmanr(p["n_yes"], p["price_residual_pct"])
    print(f"\n1. Spearman rho(n_yes, price_residual_pct) = {rho:+.2f} (p = {pval:.3f}, n = {len(p)})")

    # 2. inside sibling pairs: does the dearer model carry more equipment?
    print("\n2. Sibling pairs (dearer minus cheaper):")
    agree = total = 0
    seen = set()   # a twin group is usually also a family: count each pair of models once
    for col in ["twin_group", "family_id"]:
        for gid, g in d[d[col].str.strip() != ""].groupby(col):
            g = g.dropna(subset=["price_m"]).sort_values("price_m")
            if len(g) < 2:
                continue
            lo, hi = g.iloc[0], g.iloc[-1]
            if frozenset([lo.model_key, hi.model_key]) in seen:
                continue
            seen.add(frozenset([lo.model_key, hi.model_key]))
            dp, de = hi.price_m - lo.price_m, hi.n_yes - lo.n_yes
            total += 1
            agree += de > 0
            print(f"   {col} {gid}: {lo.model_name} -> {hi.model_name}: price +{dp:,.0f} M, equipment {de:+d}")
    if total:
        print(f"   dearer model has more equipment in {agree} of {total} pairs")

    # 3. how much is simply not stated
    ns = (d[FLAGS] == "ns").mean().sort_values(ascending=False) * 100
    print("\n3. Share of 'not stated' per flag (%):")
    print(ns.round(0).astype(int).to_string())
    print(f"\nBy brand, mean number of known flags out of {len(FLAGS)}:")
    print(d.groupby("brand")["n_known"].mean().round(1).to_string())
    return 0


if __name__ == "__main__":
    sys.exit(main())
