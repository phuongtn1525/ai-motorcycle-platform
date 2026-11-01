from __future__ import annotations

import json
import sys
from pathlib import Path

import pandas as pd
from supabase import Client

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))   # scripts/ (db.py)
from db import ConfigError, get_admin_client  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
MODELS_CSV = ROOT / "data" / "processed" / "models_ready.csv"
HISTORY_CSV = ROOT / "data" / "processed" / "price_history_ready.csv"
CHUNK = 200


def to_records(df: pd.DataFrame) -> list[dict]:
    """
    DataFrame -> list[dict] JSON-safe.
    to_json xử lý NaN->null, numpy int64/float64 -> native python, date -> ISO.
    Đây là chỗ hay lỗi nhất: NaN của pandas KHÔNG phải JSON hợp lệ.
    """
    return json.loads(df.to_json(orient="records", date_format="iso"))


def upsert(sb: Client, table: str, rows: list[dict], on_conflict: str) -> None:
    for i in range(0, len(rows), CHUNK):
        batch = rows[i : i + CHUNK]
        try:
            sb.table(table).upsert(batch, on_conflict=on_conflict).execute()
        except Exception as exc:
            print(f"\n!! Lỗi ở batch {i}-{i + len(batch)} của bảng {table}:\n{exc}")
            # in dòng đầu batch để soi nhanh trường nào vi phạm constraint
            print("Dòng đầu batch:", json.dumps(batch[0], ensure_ascii=False)[:600])
            raise
        print(f"  [{table}] {min(i + CHUNK, len(rows))}/{len(rows)}")


def main() -> int:
    try:
        sb = get_admin_client()
    except ConfigError as e:
        print(f"ERROR: {e}")
        print("\nChạy trước: python scripts/checks/test_connection.py")
        return 1

    # ---------- models ----------
    models = pd.read_csv(MODELS_CSV)
    print(f"models_ready.csv: {len(models)} dòng")
    assert models["model_key"].is_unique, "model_key bị trùng — chạy prepare_for_db.py trước"

    # int nullable: đọc lại thành Int64 để to_json không ra 2026.0
    for c in ["model_year", "price_vnd", "price_vnd_estimate", "cylinders"]:
        if c in models:
            models[c] = models[c].astype("Float64").round().astype("Int64")

    upsert(sb, "models", to_records(models), on_conflict="model_key")
    print("OK models\n")

    # ---------- price_history ----------
    hist = pd.read_csv(HISTORY_CSV)
    valid = set(models["model_key"])
    orphan = hist[~hist["model_key"].isin(valid)]
    if not orphan.empty:
        print(f"  ! bỏ {len(orphan)} dòng history không khớp model_key")
        hist = hist[hist["model_key"].isin(valid)]
    hist["price_vnd"] = hist["price_vnd"].astype("Float64").round().astype("Int64")
    hist = hist.drop_duplicates(subset=["model_key", "observed_at"], keep="last")
    print(f"price_history_ready.csv: {len(hist)} dòng")

    upsert(sb, "price_history", to_records(hist), on_conflict="model_key,observed_at")
    print("OK price_history\n")

    # ---------- verify ----------
    n_m = sb.table("models").select("id", count="exact").execute().count
    n_h = sb.table("price_history").select("id", count="exact").execute().count
    n_clean = sb.table("v_models_clean").select("id", count="exact").execute().count
    print(f"Trên DB: models={n_m}, price_history={n_h}, v_models_clean={n_clean}")
    return 0


if __name__ == "__main__":
    sys.exit(main())