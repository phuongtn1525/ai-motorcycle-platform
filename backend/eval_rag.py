"""Offline evaluation of the RAG pipeline on fixed Vietnamese scenarios.

    venv/Scripts/python -m backend.eval_rag

Each case runs the full pipeline (2 Gemini calls) and is checked by hard rules. On top of that,
every number-with-unit in the generated text (cc, HP, Nm, kg, mm, triệu/tỷ) is checked against
the DB facts of the bike it describes ("grounding"), and every mention of one of the 14 tracked
equipment items must be backed by the register (listed as standard or as optional) for that
bike. Results go to docs/rag_eval_report.md.
"""
from __future__ import annotations

import re
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable

from backend.models.schemas import RecommendRequest, RecommendResponse
from backend.rag.catalog import get_catalog
from backend.rag.pipeline import LlmError, RateLimited, recommend

from backend.config import get_settings

# one report per provider, so a run on Claude does not overwrite the Gemini one
REPORT = Path(__file__).resolve().parents[1] / "docs" / (
    "rag_eval_report.md" if get_settings().llm_provider == "gemini" else "rag_eval_report_anthropic.md")
TR = 1_000_000


@dataclass
class Case:
    name: str
    messages: list[dict]
    checks: list[tuple[str, Callable[[RecommendResponse], bool]]] = field(default_factory=list)


def picks(r):
    return [x.bike for x in r.recommendations]


def u(text):  # single user turn
    return [{"role": "user", "content": text}]


CASES = [
    Case("beginner_city_short_rider", u("Mình cao 1m60, mới lên phân khối lớn, đi phố là chính, ngân sách dưới 200 triệu."), [
        ("budget max 200M extracted", lambda r: r.needs.budget_max_vnd == 200 * TR),
        ("experience = beginner", lambda r: r.needs.experience == "beginner"),
        ("≥2 picks", lambda r: len(r.recommendations) >= 2),
        ("all picks ≤ 210M", lambda r: all(b.price_vnd and b.price_vnd <= 210 * TR for b in picks(r))),
        ("all picks ≤ 80 HP", lambda r: all((b.horsepower_hp or 0) <= 80 for b in picks(r))),
        ("all seats ≤ 800 mm", lambda r: all((b.seat_height_mm or 0) <= 800 for b in picks(r))),
    ]),
    Case("most_powerful_1_billion", u("Xe mạnh nhất tầm 1 tỷ là xe nào?"), [
        ("all picks ≤ 1.05 billion", lambda r: all(b.price_vnd and b.price_vnd <= 1050 * TR for b in picks(r))),
        ("top pick is premium tier", lambda r: bool(picks(r)) and picks(r)[0].price_tier == "premium"),
        ("top pick ≥ 150 HP", lambda r: bool(picks(r)) and (picks(r)[0].horsepower_hp or 0) >= 150),
    ]),
    Case("compare_named_models", u("So sánh Kawasaki Z900 và Yamaha MT-09 giúp mình."), [
        ("intent = compare", lambda r: r.needs.intent == "compare"),
        ("Z900 among picks", lambda r: any(b.model_key == "kawasaki--z900--na" for b in picks(r))),
        ("an MT-09 among picks", lambda r: any(b.model_key.startswith("yamaha--mt-09") for b in picks(r))),
    ]),
    Case("touring_two_up", u("Mình đã chạy PKL 5 năm, cần xe đi tour đường dài chở vợ, tầm 600 triệu."), [
        ("experience = experienced", lambda r: r.needs.experience == "experienced"),
        ("all picks touring/adventure", lambda r: bool(picks(r)) and all(b.segment in ("touring", "sport_touring", "adventure") for b in picks(r))),
        ("all picks ≤ 630M", lambda r: all(b.price_vnd and b.price_vnd <= 630 * TR for b in picks(r))),
    ]),
    Case("cruiser_range", u("Thích dòng cruiser, ngân sách từ 500 đến 900 triệu."), [
        ("budget min 500M / max 900M", lambda r: r.needs.budget_min_vnd == 500 * TR and r.needs.budget_max_vnd == 900 * TR),
        ("all picks cruiser", lambda r: bool(picks(r)) and all(b.segment == "cruiser" for b in picks(r))),
        ("all picks 450M–945M", lambda r: all(b.price_vnd and 450 * TR <= b.price_vnd <= 945 * TR for b in picks(r))),
    ]),
    Case("exclude_brand", u("Mình cần naked tầm 300 triệu nhưng không thích Honda."), [
        ("no Honda", lambda r: bool(picks(r)) and all(b.brand != "honda" for b in picks(r))),
        ("all picks naked", lambda r: all(b.segment == "naked" for b in picks(r))),
    ]),
    Case("exclude_brand_short_name", u("Cần xe touring tầm 1 tỷ 2, đã chạy PKL lâu năm, không thích Harley."), [
        ("no Harley-Davidson", lambda r: bool(picks(r)) and all(b.brand != "harley_davidson" for b in picks(r))),
        ("all picks ≤ 1.26 billion", lambda r: all(b.price_vnd and b.price_vnd <= 1260 * TR for b in picks(r))),
    ]),
    Case("offroad_beginner", u("Mới chơi, muốn xe đi được đường đất, off-road nhẹ, khoảng 250 triệu."), [
        ("offroad purpose", lambda r: "offroad" in r.needs.purposes),
        ("all picks adventure or scrambler", lambda r: bool(picks(r)) and all(b.segment == "adventure" or b.category == "scrambler" for b in picks(r))),
        ("all picks ≤ 80 HP", lambda r: all((b.horsepower_hp or 0) <= 80 for b in picks(r))),
    ]),
    Case("multi_turn", [
        {"role": "user", "content": "Mình muốn mua xe để đi phượt."},
        {"role": "assistant", "content": "Bạn có ngân sách khoảng bao nhiêu và đã có kinh nghiệm lái phân khối lớn chưa?"},
        {"role": "user", "content": "Tầm 400 triệu, mình đã đi PKL được 2 năm."},
    ], [
        ("touring purpose kept from turn 1", lambda r: "touring" in r.needs.purposes),
        ("budget 400M from turn 2", lambda r: r.needs.budget_max_vnd == 400 * TR),
        ("all picks ≤ 420M", lambda r: bool(picks(r)) and all(b.price_vnd and b.price_vnd <= 420 * TR for b in picks(r))),
    ]),
    Case("touring_equipment", u("Mình cần xe touring có cruise control và sưởi tay lái, ngân sách 700 triệu đến 1 tỷ 2."), [
        ("all picks touring/sport touring/adventure", lambda r: bool(picks(r)) and all(b.segment in ("touring", "sport_touring", "adventure") for b in picks(r))),
        ("all picks ≤ 1.26 billion", lambda r: all(b.price_vnd and b.price_vnd <= 1260 * TR for b in picks(r))),
        ("every equipment claim backed by the register", lambda r: not equipment_claims(r)[2]),
    ]),
    Case("chitchat", u("Cảm ơn bạn nhé!"), [
        ("intent = chitchat", lambda r: r.needs.intent == "chitchat"),
        ("no picks", lambda r: len(r.recommendations) == 0),
    ]),
    Case("market_question", u("Giá xe phân khối lớn ở Việt Nam có hay thay đổi không?"), [
        ("intent = question", lambda r: r.needs.intent == "question"),
        ("reply not empty", lambda r: len(r.reply) > 40),
    ]),
]

# ---------------------------------------------------------------- grounding

UNIT_FIELDS = {"cc": "displacement_cc", "hp": "horsepower_hp", "mã lực": "horsepower_hp",
               "nm": "torque_nm", "kg": "weight_kg", "mm": "seat_height_mm"}
NUM_UNIT = re.compile(r"(\d+(?:[.,]\d+)*)\s*(cc|hp|mã lực|nm|kg|mm|triệu|tỷ)\b", re.IGNORECASE)
# a number right after one of these words is a threshold ("dưới 100 mã lực", "over 200 HP"): it
# is grounded when the bike's own value satisfies the comparison, not when it equals the number
ABOVE = re.compile(r"(?:hơn|trên|over|above|more than|at least)\s*$", re.IGNORECASE)
BELOW = re.compile(r"(?:dưới|under|below|less than)\s*$", re.IGNORECASE)


def _vn_number(s: str, unit: str) -> float:
    if unit == "tỷ":                                   # "1,27 tỷ" -> 1.27
        return float(s.replace(".", "").replace(",", "."))
    if re.fullmatch(r"\d{1,3}(\.\d{3})+", s):          # "1.084" -> 1084
        return float(s.replace(".", ""))
    return float(s.replace(",", "."))


def grounding(r: RecommendResponse) -> tuple[int, int, list[str]]:
    budgets = [v for v in (r.needs.budget_min_vnd, r.needs.budget_max_vnd) if v]
    # differences between two recommended bikes ("20 kg heavier than the MT-09") are derived
    # from DB values too, so they count as grounded
    bikes = [x.bike for x in r.recommendations]
    diffs = {f: {abs(getattr(a, f) - getattr(c, f)) for a in bikes for c in bikes
                 if a is not c and getattr(a, f) is not None and getattr(c, f) is not None}
             for f in set(UNIT_FIELDS.values())}
    # price gaps between two recommended bikes ("20 M more than the MT-09") are derived too
    prices = [x.price_vnd for x in bikes if x.price_vnd]
    price_gaps = {abs(a - c) for a in prices for c in prices if a != c}
    ok = total = 0
    bad = []
    for rec in r.recommendations:
        b = rec.bike
        for text in [rec.headline, *rec.reasons, *rec.caveats]:
            for m in NUM_UNIT.finditer(text):
                num, unit = m.group(1), m.group(2)
                unit_l = unit.lower()
                try:
                    v = _vn_number(num, unit_l)
                except ValueError:
                    continue
                total += 1
                before = text[:m.start()]
                if unit_l in ("triệu", "tỷ"):
                    vnd = v * (1e9 if unit_l == "tỷ" else 1e6)
                    refs = [x for x in [b.price_vnd, *budgets] if x]
                    if b.price_vnd:
                        # "saves ~25 M vs the budget" (budget − price) and "31 M over the budget"
                        # (price − budget) are both derived from facts
                        refs += [abs(bud - b.price_vnd) for bud in budgets if bud != b.price_vnd]
                    refs += list(price_gaps)
                    good = any(abs(vnd - ref) <= max(0.03 * ref, 1e6) for ref in refs)
                else:
                    field_ = UNIT_FIELDS[unit_l]
                    ref = getattr(b, field_)
                    if ref is not None and ABOVE.search(before):
                        good = ref > v
                    elif ref is not None and BELOW.search(before):
                        good = ref < v
                    else:
                        good = (ref is not None and abs(v - ref) <= max(0.02 * ref, 1.0)) or \
                            any(abs(v - d) <= 1.0 for d in diffs[field_])
                ok += good
                if not good:
                    bad.append(f"{b.brand_label} {b.model_name}: '{num} {unit}' in “{text}”")
    return ok, total, bad


# ---------------------------------------------------------------- equipment claims

# words that name one of the 14 tracked items (Vietnamese and English, lower case). Items the
# register does not track (heated seat, ABS in general, …) are not checked.
EQUIP_WORDS = {
    "equip_riding_modes": ["chế độ lái", "riding mode"],
    "equip_traction_control": ["kiểm soát lực kéo", "traction control", "chống trượt"],
    "equip_cornering_abs": ["abs vào cua", "abs khi vào cua", "abs cornering", "cornering abs"],
    "equip_quickshifter": ["quickshifter", "sang số nhanh"],
    "equip_cruise_control": ["cruise control", "ga tự động"],
    "equip_tft_display": ["tft"],
    "equip_connectivity": ["kết nối điện thoại", "kết nối smartphone", "connectivity", "bluetooth"],
    "equip_electronic_suspension": ["phuộc điện tử", "giảm xóc điện tử", "electronic suspension", "semi-active", "bán chủ động"],
    "equip_heated_grips": ["sưởi tay", "tay nắm sưởi", "heated grip"],
    "equip_keyless": ["keyless", "khóa thông minh"],
    "equip_tpms": ["áp suất lốp", "tpms", "tyre pressure", "tire pressure"],
    "equip_luggage_included": ["thùng hành lý", "thùng sau", "vali", "luggage", "pannier"],
    "equip_brembo": ["brembo"],
    "equip_ohlins_suspension": ["öhlins", "ohlins"],
}


# saying that the data are silent is what the prompt asks for, not a claim about the bike
NOT_STATED = ("không ghi rõ", "không nêu", "chưa rõ", "chưa có thông tin", "không có thông tin",
              "cần xác nhận", "not stated", "not listed", "not mentioned", "does not say", "check with")


def equipment_claims(r: RecommendResponse, rows: dict | None = None) -> tuple[int, int, list[str]]:
    """A mention is backed when the register lists the item for that bike, as standard or as
    optional, or when the sentence says the data do not state it; 'not stated' or a bike the
    register does not describe backs no claim that the bike has or lacks the item."""
    rows = get_catalog().by_key() if rows is None else rows
    ok = total = 0
    bad = []
    for rec in r.recommendations:
        row = rows.get(rec.bike.model_key, {})
        described = row.get("equipment_source") == "register"
        for text in [rec.headline, *rec.reasons, *rec.caveats]:
            low = text.lower()
            for col, words in EQUIP_WORDS.items():
                if any(w in low for w in words):
                    total += 1
                    good = (described and row.get(col) in ("yes", "no")) or any(w in low for w in NOT_STATED)
                    ok += good
                    if not good:
                        bad.append(f"{rec.bike.brand_label} {rec.bike.model_name}: {col.removeprefix('equip_')} "
                                   f"(register: {row.get(col) if described else 'not described'}) in “{text}”")
    return ok, total, bad


def main() -> None:
    lines = ["# RAG evaluation report", "", f"Generated by `backend/eval_rag.py` on {time.strftime('%Y-%m-%d %H:%M')}.", ""]
    passed = total = g_ok = g_total = e_ok = e_total = 0
    latencies, models_used = [], []
    for case in CASES:
        # free tier: 5 requests/minute on gemini-2.5-flash -> one case every ~13 s; on a 429
        # wait out the minute window once and retry
        if get_settings().llm_provider == "gemini":
            time.sleep(13)
        t = time.time()
        try:
            try:
                r = recommend(RecommendRequest(messages=case.messages))
            except RateLimited:
                print(f"{case.name:28s} rate limited, waiting 60 s")
                time.sleep(60)
                t = time.time()
                r = recommend(RecommendRequest(messages=case.messages))
        except LlmError as e:
            total += len(case.checks)
            lines += [f"## {case.name}", "", f"- ❌ pipeline error: {e}", ""]
            print(f"{case.name:28s} ERROR {e}")
            continue
        latencies.append(time.time() - t)
        ok, n, bad = grounding(r)
        g_ok += ok; g_total += n
        eq_ok, eq_n, eq_bad = equipment_claims(r)
        e_ok += eq_ok; e_total += eq_n
        lines += [f"## {case.name}", "", f"**Input:** {case.messages[-1]['content']}", "",
                  f"Needs: `{r.needs.model_dump_json(exclude_none=True, exclude_defaults=True)}`", "",
                  f"Picks: " + (", ".join(f"{x.bike.brand_label} {x.bike.model_name} ({x.match_score})" for x in r.recommendations) or "—"),
                  "", f"Latency {latencies[-1]:.1f}s · candidates {r.candidates_considered} · "
                      f"dropped (hallucinated) picks {len(r.dropped_picks)} · grounded numbers {ok}/{n} · "
                      f"backed equipment claims {eq_ok}/{eq_n} · "
                      f"answered by `{r.model}`", ""]
        models_used.append(r.model)
        for label, fn in case.checks:
            res = bool(fn(r))
            passed += res; total += 1
            lines.append(f"- {'✅' if res else '❌'} {label}")
        for x in bad:
            lines.append(f"- ⚠️ ungrounded: {x}")
        for x in eq_bad:
            lines.append(f"- ⚠️ equipment not in the register: {x}")
        lines.append("")
        print(f"{case.name:28s} checks {sum(bool(f(r)) for _, f in case.checks)}/{len(case.checks)}  "
              f"grounded {ok}/{n}  equipment {eq_ok}/{eq_n}  dropped {len(r.dropped_picks)}  {latencies[-1]:.1f}s")

    summary = [f"**Checks passed: {passed}/{total}** · **grounded numbers: {g_ok}/{g_total}"
               f" ({g_ok / max(g_total, 1):.0%})** · **backed equipment claims: {e_ok}/{e_total}** · ranking model(s): {', '.join(sorted(set(models_used))) or '—'} · median latency {(sorted(latencies)[len(latencies) // 2] if latencies else 0):.1f}s", ""]
    REPORT.write_text("\n".join(lines[:4] + summary + lines[4:]), encoding="utf-8")
    print("\n" + summary[0])
    print(f"[written] {REPORT}")


if __name__ == "__main__":
    main()
