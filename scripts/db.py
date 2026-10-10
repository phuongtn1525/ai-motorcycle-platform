from __future__ import annotations

import os
import sys
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv
from supabase import Client, create_client

ROOT = Path(__file__).resolve().parents[1]
ENV_PATH = ROOT / ".env"

# override=True: giá trị trong .env thắng biến môi trường cũ của Windows.
# Không có dòng này, một lần set biến hệ thống sai là debug cả buổi.
load_dotenv(ENV_PATH, override=True)


class ConfigError(RuntimeError):
    pass


def _require(name: str) -> str:
    val = os.getenv(name)
    if not val or not val.strip():
        raise ConfigError(
            f"Thiếu biến {name}.\n"
            f"  -> Tạo file {ENV_PATH} theo mẫu .env.example\n"
            f"  -> Lấy giá trị ở Supabase Dashboard > Settings > API Keys"
        )
    val = val.strip().strip('"').strip("'")  # Windows hay copy kèm dấu nháy
    return val


def _validate_url(url: str) -> str:
    if not url.startswith("https://"):
        raise ConfigError(f"SUPABASE_URL phải bắt đầu bằng https:// — đang là: {url!r}")
    if not url.endswith(".supabase.co"):
        raise ConfigError(
            f"SUPABASE_URL sai định dạng: {url!r}\n"
            f"  Đúng: https://abcdefghijklm.supabase.co  (KHÔNG có /rest/v1, không có dấu / cuối)"
        )
    return url.rstrip("/")


def _key_role(key: str) -> str:
    """
    Trả về 'public' | 'secret' | 'unknown'.

    Supabase có 2 định dạng key song song:
      - MỚI (project tạo từ 11/2025): sb_publishable_... / sb_secret_...
      - CŨ (JWT):  eyJ...  giải mã payload có "role": "anon" | "service_role"
    Legacy sẽ bị khai tử cuối 2026 -> ưu tiên dùng key mới.
    """
    key = key.strip()

    # --- định dạng mới ---
    if key.startswith("sb_publishable_"):
        return "public"
    if key.startswith("sb_secret_"):
        return "secret"

    # --- định dạng JWT cũ ---
    if key.startswith("eyJ"):
        import base64
        import json

        try:
            payload = key.split(".")[1]
            payload += "=" * (-len(payload) % 4)  # pad base64
            role = json.loads(base64.urlsafe_b64decode(payload)).get("role")
            if role == "anon":
                return "public"
            if role == "service_role":
                return "secret"
        except Exception:
            pass
    return "unknown"


@lru_cache(maxsize=1)
def get_admin_client() -> Client:
    """Client secret (sb_secret_ / service_role) — ghi được, bypass RLS.
    CHỈ dùng trong script Python phía server. KHÔNG BAO GIỜ đưa vào frontend."""
    url = _validate_url(_require("SUPABASE_URL"))
    key = _require("SUPABASE_SECRET_KEY")
    role = _key_role(key)
    if role == "public":
        raise ConfigError(
            "SUPABASE_SECRET_KEY đang chứa key CÔNG KHAI (publishable/anon), "
            "không phải secret.\n"
            "  -> Dashboard > Settings > API Keys > Secret keys > Reveal\n"
            "     (key bắt đầu bằng sb_secret_)"
        )
    if role == "unknown":
        raise ConfigError(
            f"SUPABASE_SECRET_KEY không nhận dạng được (len={len(key)}).\n"
            "  Phải bắt đầu bằng 'sb_secret_' (mới) hoặc 'eyJ' (JWT cũ).\n"
            "  Nếu đang dán nhầm JWT Secret hoặc Project ID -> lấy lại ở tab API Keys."
        )
    return create_client(url, key)


@lru_cache(maxsize=1)
def get_client() -> Client:
    """Client publishable (sb_publishable_ / anon) — đọc theo RLS.
    Đây là key dùng cho React/Vite frontend."""
    url = _validate_url(_require("SUPABASE_URL"))
    key = _require("SUPABASE_PUBLISHABLE_KEY")
    role = _key_role(key)
    if role == "secret":
        raise ConfigError(
            "SUPABASE_PUBLISHABLE_KEY đang chứa SECRET key. Cực kỳ nguy hiểm — "
            "key này bypass toàn bộ RLS, nếu lọt vào bundle React là mất sạch DB."
        )
    return create_client(url, key)


if __name__ == "__main__":
    try:
        get_admin_client()
        print("Config hợp lệ.")
    except ConfigError as e:
        print(f"ERROR: {e}")
        sys.exit(1)