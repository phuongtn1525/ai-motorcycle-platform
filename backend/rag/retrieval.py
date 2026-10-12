"""Step 2 — deterministic retrieval: hard filters + a transparent soft score per bike.

The LLM never sees the whole catalogue. It only ranks the candidates returned here, and every
number it can talk about comes from these rows. Scores are heuristics, documented inline, so the
selection can be explained without the LLM.
"""
from __future__ import annotations

from dataclasses import dataclass, field

from backend.models.schemas import UserNeeds
from backend.rag.catalog import normalize

# how well each segment serves each purpose (0..1). sport_touring = road tourers on 17" wheels
# (Tracer 9, F 900 XR, Tiger Sport); touring = baggers and full dressers.
PURPOSE_AFFINITY: dict[str, dict[str, float]] = {
    "city_commute": {"naked": 1.0, "retro": 1.0, "cruiser": 0.5, "sport_touring": 0.5, "adventure": 0.4, "sport": 0.4, "touring": 0.1},
    "touring":      {"touring": 1.0, "sport_touring": 1.0, "adventure": 1.0, "cruiser": 0.5, "sport": 0.3, "naked": 0.3, "retro": 0.2},
    "offroad":      {"adventure": 1.0, "retro": 0.3, "naked": 0.1, "sport_touring": 0.1, "sport": 0.0, "cruiser": 0.0, "touring": 0.0},
    "track":        {"sport": 1.0, "naked": 0.6, "sport_touring": 0.3, "adventure": 0.1, "retro": 0.1, "cruiser": 0.0, "touring": 0.0},
    "cruising":     {"cruiser": 1.0, "touring": 0.8, "retro": 0.5, "sport_touring": 0.4, "naked": 0.3, "adventure": 0.3, "sport": 0.1},
    "leisure":      {"naked": 0.8, "retro": 0.8, "sport_touring": 0.8, "cruiser": 0.7, "adventure": 0.7, "sport": 0.6, "touring": 0.6},
    "passenger":    {"touring": 1.0, "sport_touring": 0.9, "adventure": 0.8, "cruiser": 0.7, "naked": 0.4, "retro": 0.4, "sport": 0.1},
}
# scramblers are filed under retro but are the retro bikes that can leave the tarmac
OFFROAD_CATEGORIES = {"scrambler"}

WEIGHTS = {"segment": 0.30, "budget": 0.20, "experience": 0.20, "seat": 0.10, "value": 0.10, "priority": 0.10}
VALUE_SCORE = {"underpriced": 1.0, "fair": 0.6, "overpriced": 0.3}
BUDGET_STRETCH = 1.05     # a bike up to 5% over the stated maximum is kept, and flagged
BUDGET_FLOOR = 0.90       # ... and down to 90% of a stated minimum


@dataclass
class Candidate:
    bike: dict
    score: float
    parts: dict[str, float]
    flags: list[str] = field(default_factory=list)
    forced: bool = False      # explicitly named by the user


def _segment_fit(bike: dict, needs: UserNeeds) -> float:
    seg = bike.get("segment")
    if needs.preferred_segments:
        return 1.0 if seg in needs.preferred_segments else 0.15
    if not needs.purposes:
        return 0.6
    fits = []
    for p in needs.purposes:
        f = PURPOSE_AFFINITY[p].get(seg, 0.3)
        if p == "offroad" and bike.get("category") in OFFROAD_CATEGORIES:
            f = max(f, 0.6)
        fits.append(f)
    return sum(fits) / len(fits)


def _budget_fit(bike: dict, needs: UserNeeds) -> float:
    price = bike.get("price_vnd")
    if needs.budget_max_vnd is None:
        return 0.6 if price is None else 0.8
    ratio = price / needs.budget_max_vnd
    if ratio > 1.0:
        return 0.6            # within the stretch margin only
    if ratio >= 0.7:
        return 1.0            # uses the budget well
    if ratio >= 0.5:
        return 0.8
    return 0.55               # far below budget: may under-serve the buyer


def _experience_fit(bike: dict, needs: UserNeeds) -> float:
    hp = bike.get("horsepower_hp") or 0
    kg = bike.get("weight_kg") or 0
    if needs.experience == "beginner":
        f = 1.0 if hp <= 60 else 0.7 if hp <= 80 else 0.3 if hp <= 110 else 0.0
        if kg > 230:
            f -= 0.2
        return max(f, 0.0)
    if needs.experience == "intermediate":
        return 1.0 if hp <= 120 else 0.6 if hp <= 160 else 0.3
    return 1.0


def _seat_fit(bike: dict, needs: UserNeeds) -> float:
    seat = bike.get("seat_height_mm")
    if seat is None:
        return 0.6
    if needs.rider_height_cm:
        # heuristic: a seat up to ~4.7 mm per cm of rider height is comfortable
        # (170 cm -> ~800 mm, 160 cm -> ~750 mm); each 20 mm above costs a quarter
        comfy = needs.rider_height_cm * 4.7
    elif "low_seat" in needs.priorities:
        comfy = 790
    else:
        return 0.8
    over = max(seat - comfy, 0)
    return max(1.0 - over / 80, 0.0)


def _priority_fit(bike: dict, needs: UserNeeds, ranges: dict[str, tuple[float, float]]) -> float:
    def scaled(col: str, invert: bool = False) -> float:
        v = bike.get(col)
        lo, hi = ranges[col]
        if v is None or hi == lo:
            return 0.5
        x = (v - lo) / (hi - lo)
        return 1 - x if invert else x

    scores = []
    for p in needs.priorities:
        if p == "power":
            scores.append(scaled("horsepower_hp"))
        elif p == "light_weight":
            scores.append(scaled("weight_kg", invert=True))
        elif p == "long_range":
            scores.append(scaled("tank_liter"))
        elif p == "comfort":
            scores.append(1.0 if bike.get("segment") in ("touring", "sport_touring", "adventure", "cruiser") else 0.4)
        elif p == "prestige":
            scores.append(1.0 if bike.get("price_tier") in ("premium", "flagship") else 0.4)
        elif p == "value":
            scores.append(VALUE_SCORE.get(bike.get("price_value_flag"), 0.5))
        elif p == "low_seat":
            continue                      # handled by the seat score
    return sum(scores) / len(scores) if scores else 0.6


def _mentioned(bikes: list[dict], mentions: list[str]) -> set[str]:
    keys = set()
    for m in mentions:
        n = normalize(m)
        if len(n) < 3:
            continue
        for b in bikes:
            model_n = normalize(b["model_name"])
            # very short model names ("R3", "S1") would match inside unrelated mentions
            if n in b["search_name"] or (len(model_n) >= 3 and model_n in n):
                keys.add(b["model_key"])
    return keys


def retrieve(bikes: list[dict], needs: UserNeeds, k: int) -> list[Candidate]:
    # brand names are matched loosely: "Harley" must hit "Harley-Davidson", "RE" is too short
    excluded = [n for x in needs.excluded_brands if len(n := normalize(x)) >= 3]
    preferred = [n for x in needs.preferred_brands if len(n := normalize(x)) >= 3]

    def brand_in(b: dict, names: list[str]) -> bool:
        full = normalize(b["brand_label"]) + " " + normalize(b["brand"])
        return any(n in full for n in names)

    forced_keys = _mentioned(bikes, needs.mentioned_models)

    num_cols = ("horsepower_hp", "weight_kg", "tank_liter")
    ranges = {c: (min(v for b in bikes if (v := b.get(c)) is not None),
                  max(v for b in bikes if (v := b.get(c)) is not None)) for c in num_cols}

    out: list[Candidate] = []
    for b in bikes:
        forced = b["model_key"] in forced_keys
        flags: list[str] = []
        if not forced:
            if brand_in(b, excluded):
                continue
            price = b.get("price_vnd")
            if needs.budget_max_vnd is not None or needs.budget_min_vnd is not None:
                if price is None:
                    continue          # "on request": cannot be checked against a budget
                if needs.budget_max_vnd is not None and price > needs.budget_max_vnd * BUDGET_STRETCH:
                    continue
                if needs.budget_min_vnd is not None and price < needs.budget_min_vnd * BUDGET_FLOOR:
                    continue
        if needs.budget_max_vnd is not None and b.get("price_vnd") and b["price_vnd"] > needs.budget_max_vnd:
            flags.append("over_budget")
        if b.get("price_vnd") is None:
            flags.append("price_on_request")
        if b.get("model_status") == "discontinued":
            flags.append("discontinued")

        parts = {
            "segment": _segment_fit(b, needs),
            "budget": _budget_fit(b, needs) if b.get("price_vnd") is not None or needs.budget_max_vnd is None else 0.0,
            "experience": _experience_fit(b, needs),
            "seat": _seat_fit(b, needs),
            "value": VALUE_SCORE.get(b.get("price_value_flag"), 0.5),
            "priority": _priority_fit(b, needs, ranges),
        }
        score = sum(WEIGHTS[n] * v for n, v in parts.items())
        if preferred and brand_in(b, preferred):
            score += 0.08
        if "discontinued" in flags:
            score -= 0.05
        out.append(Candidate(bike=b, score=round(max(score, 0.0) * 100, 1), parts=parts,
                             flags=flags, forced=forced))

    out.sort(key=lambda c: c.score, reverse=True)
    forced_c = [c for c in out if c.forced]
    rest = [c for c in out if not c.forced][: max(k - len(forced_c), 0)]
    return forced_c + rest
