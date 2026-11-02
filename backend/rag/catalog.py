"""Knowledge base of the RAG layer: the bike catalogue + the market insights text.

Both are small (≈180 rows, ≈5 KB of text), so they are held in memory and refreshed on a TTL
instead of being embedded in a vector store. Retrieval over them is structured (see retrieval.py).
"""
from __future__ import annotations

import re
import threading
import time
from dataclasses import dataclass

from supabase import create_client

from backend.config import get_settings

COLUMNS = (
    "model_key,brand,model_name,segment,category,price_vnd,price_status,price_vnd_url,"
    "source_url_crawl,displacement_cc,horsepower_hp,torque_nm,weight_kg,seat_height_mm,"
    "tank_liter,price_tier,price_value_flag,price_residual_pct,model_status,equipment_source,"
)
# Standard equipment from the user's register (sql/11): 'yes' = listed as standard, 'no' =
# optional or not fitted, 'ns' = not stated. Used to ground what the answer says about
# equipment, never to score bikes: brands are described in very different detail.
EQUIPMENT = {
    "equip_riding_modes": "riding modes", "equip_traction_control": "traction control",
    "equip_cornering_abs": "cornering ABS", "equip_quickshifter": "quickshifter",
    "equip_cruise_control": "cruise control", "equip_tft_display": "TFT display",
    "equip_connectivity": "smartphone connectivity",
    "equip_electronic_suspension": "electronic suspension", "equip_heated_grips": "heated grips",
    "equip_keyless": "keyless ignition", "equip_tpms": "tyre pressure monitoring",
    "equip_luggage_included": "luggage included", "equip_brembo": "Brembo brakes",
    "equip_ohlins_suspension": "Öhlins suspension",
}
COLUMNS += ",".join(EQUIPMENT)
NUMERIC = ("price_vnd", "displacement_cc", "horsepower_hp", "torque_nm", "weight_kg",
           "seat_height_mm", "tank_liter", "price_residual_pct")

BRAND_LABELS = {
    "aprilia": "Aprilia", "benda": "Benda", "bmw": "BMW", "brixton": "Brixton",
    "cfmoto": "CFMoto", "ducati": "Ducati", "harley_davidson": "Harley-Davidson",
    "honda": "Honda", "kawasaki": "Kawasaki", "moto_guzzi": "Moto Guzzi",
    "qj_motor": "QJ Motor", "royal_enfield": "Royal Enfield", "triumph": "Triumph",
    "voge": "Voge", "yamaha": "Yamaha",
}


def normalize(text: str) -> str:
    """Lower-case alphanumerics only — used to match free-text model mentions."""
    return re.sub(r"[^a-z0-9]", "", text.lower())


@dataclass
class Catalog:
    bikes: list[dict]
    insights: str
    loaded_at: float

    def by_key(self) -> dict[str, dict]:
        return {b["model_key"]: b for b in self.bikes}


_lock = threading.Lock()
_cache: Catalog | None = None


def _fetch_bikes() -> list[dict]:
    s = get_settings()
    client = create_client(s.supabase_url, s.supabase_key)
    rows, start, page = [], 0, 1000
    while True:
        # market population: superseded old-year SKUs would only duplicate their successor
        chunk = (client.table("v_models_market").select(COLUMNS).order("model_key")
                 .range(start, start + page - 1).execute().data)
        rows.extend(chunk)
        if len(chunk) < page:
            break
        start += page
    for r in rows:
        for c in NUMERIC:
            r[c] = None if r.get(c) in (None, "") else float(r[c])
        if r["price_vnd"] is not None:
            r["price_vnd"] = int(r["price_vnd"])
        r["brand_label"] = BRAND_LABELS.get(r["brand"], r["brand"])
        r["search_name"] = normalize(f"{r['brand_label']} {r['model_name']}")
    return rows


def get_catalog(force: bool = False) -> Catalog:
    """Cached catalogue; reloaded after `catalog_ttl_seconds` or on demand."""
    global _cache
    s = get_settings()
    with _lock:
        if force or _cache is None or time.time() - _cache.loaded_at > s.catalog_ttl_seconds:
            insights = s.insights_path.read_text(encoding="utf-8") if s.insights_path.exists() else ""
            _cache = Catalog(bikes=_fetch_bikes(), insights=insights, loaded_at=time.time())
        return _cache
