"""Equipment claims must be backed by the register (step 4 of the pipeline, and the eval grader).

The ranking prompt allows the model to name an item as fitted or missing only when the register
lists it for that bike. Prompts are not guarantees, so the pipeline also removes every sentence
that names one of the 14 tracked items for a bike whose register entry does not list that item
(as standard or as optional), unless the sentence says that the data do not state it. The eval
uses the same words to grade the answers, so what the guard removes and what the grader counts
are one definition.
"""
from __future__ import annotations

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


def mentioned_items(text: str) -> list[str]:
    """The tracked equipment columns a sentence names."""
    low = text.lower()
    return [col for col, words in EQUIP_WORDS.items() if any(w in low for w in words)]


def is_backed(text: str, col: str, row: dict) -> bool:
    """A mention is backed when the register lists the item for the bike (standard or optional),
    or when the sentence says the data do not state it."""
    described = row.get("equipment_source") == "register"
    return (described and row.get(col) in ("yes", "no")) or any(w in text.lower() for w in NOT_STATED)


def unsupported(text: str, row: dict) -> list[str]:
    """The items a sentence claims for the bike without the register behind it."""
    return [col for col in mentioned_items(text) if not is_backed(text, col, row)]
