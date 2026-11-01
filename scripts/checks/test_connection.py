from __future__ import annotations

import socket
import sys
from pathlib import Path
from urllib.parse import urlparse

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))   # scripts/ (db.py)

PASS, FAIL, WARN = "  [OK]  ", "  [X]   ", "  [!]   "
failures = 0


def step(n: int, title: str) -> None:
    print(f"\n{n}. {title}")


def ok(msg: str) -> None:
    print(PASS + msg)


def bad(msg: str, fix: str = "") -> None:
    global failures
    failures += 1
    print(FAIL + msg)
    if fix:
        for line in fix.strip().splitlines():
            print("        " + line.strip())


def warn(msg: str) -> None:
    print(WARN + msg)


def main() -> int:
    print("=" * 62)
    print(" CHẨN ĐOÁN KẾT NỐI SUPABASE — Elarus")
    print("=" * 62)

    # ---------------------------------------------------------- 1. thư viện
    step(1, "Thư viện")
    try:
        from importlib.metadata import version

        import supabase  # noqa: F401

        print(f"        python       : {sys.version.split()[0]}")
        print(f"        supabase-py  : {version('supabase')}")
        print(f"        httpx        : {version('httpx')}")
        ok("import supabase thành công")
    except ImportError as e:
        bad(
            f"không import được: {e}",
            "pip install supabase python-dotenv pandas\n"
            "Nếu Python 3.14 build lỗi wheel: dùng 3.12/3.13 cho venv này.",
        )
        return 1

    # ---------------------------------------------------------- 2. .env
    step(2, "File .env & biến môi trường")
    try:
        from db import ENV_PATH, ConfigError, _key_role, _require, _validate_url
    except Exception as e:
        bad(f"không import được db.py: {e}")
        return 1

    if not ENV_PATH.exists():
        bad(
            f"không thấy {ENV_PATH}",
            "Copy .env.example thành .env rồi điền giá trị thật.",
        )
        return 1
    ok(f"tìm thấy {ENV_PATH}")

    try:
        url = _validate_url(_require("SUPABASE_URL"))
        ok(f"SUPABASE_URL   = {url}")
    except ConfigError as e:
        bad(str(e))
        return 1

    keys = {}
    for name in ("SUPABASE_SECRET_KEY", "SUPABASE_PUBLISHABLE_KEY"):
        try:
            k = _require(name)
            keys[name] = k
            role = _key_role(k)
            fmt = "mới" if k.startswith("sb_") else "JWT cũ"
            ok(f"{name:26s} loại={role:8s} format={fmt:7s} len={len(k)}")
        except ConfigError as e:
            if name == "SUPABASE_PUBLISHABLE_KEY":
                warn(f"{name} chưa có — bỏ qua bước test RLS")
            else:
                bad(str(e))
                return 1

    if _key_role(keys["SUPABASE_SECRET_KEY"]) != "secret":
        bad(
            "SUPABASE_SECRET_KEY không phải key bí mật",
            "Dashboard > Settings > API Keys > Secret keys > Reveal (sb_secret_...)",
        )
        return 1
    if any(k.startswith("eyJ") for k in keys.values()):
        warn("đang dùng legacy JWT key — Supabase khai tử cuối 2026, nên chuyển sang sb_*")

    # ---------------------------------------------------------- 3. DNS
    step(3, "DNS / mạng")
    host = urlparse(url).hostname
    try:
        ip = socket.gethostbyname(host)
        ok(f"{host} -> {ip}")
    except socket.gaierror:
        bad(
            f"không phân giải được {host}",
            "Sai project ref, hoặc project đang bị pause "
            "(free tier tự pause sau 7 ngày không dùng — vào Dashboard bấm Restore).",
        )
        return 1

    # ---------------------------------------------------------- 4. auth
    step(4, "Xác thực secret key")
    from db import get_admin_client

    try:
        sb = get_admin_client()
        sb.table("models").select("id", count="exact", head=True).execute()
        ok("secret key xác thực thành công")
    except Exception as e:
        msg = str(e)
        if "does not exist" in msg or "PGRST205" in msg or "42P01" in msg:
            bad(
                "kết nối được nhưng CHƯA CÓ BẢNG 'models'",
                "Chạy sql/01_schema.sql trong Supabase SQL Editor trước.",
            )
        elif "Invalid API key" in msg or "JWT" in msg:
            bad("key sai hoặc đã bị rotate", "Lấy lại key ở Dashboard > Settings > API Keys")
        else:
            bad(f"lỗi: {msg[:300]}")
        return 1

    # ---------------------------------------------------------- 5. schema
    step(5, "Bảng & view")
    expected = {
        "models": "table",
        "price_history": "table",
        "v_models_clean": "view",
        "v_models_priced": "view",
        "v_segment_positioning": "view",
        "v_price_changes": "view",
    }
    counts = {}
    for name, kind in expected.items():
        try:
            r = sb.table(name).select("*", count="exact", head=True).execute()
            counts[name] = r.count
            ok(f"{kind:5s} {name:24s} {r.count:>5} dòng")
        except Exception as e:
            bad(f"{kind} {name} không truy cập được: {str(e)[:120]}",
                "Chạy lại sql/01_schema.sql — có thể phần view bị lỗi giữa chừng.")

    # ---------------------------------------------------------- 6. ghi thử
    step(6, "Quyền ghi (insert + rollback)")
    probe = "__connftest__--probe--na"
    try:
        sb.table("models").upsert(
            {
                "model_key": probe,
                "brand": "__test__",
                "model_name": "connection probe",
                "category": "naked",
                "match_status": "crawl_only",
                "price_status": "undetermined",
            },
            on_conflict="model_key",
        ).execute()
        ok("insert thành công")
        sb.table("models").delete().eq("model_key", probe).execute()
        ok("delete thành công (đã dọn dòng test)")
    except Exception as e:
        bad(f"không ghi được: {str(e)[:300]}",
            "Nếu lỗi nhắc tới constraint -> DDL đúng nhưng payload test sai; "
            "nếu nhắc RLS -> key đang là publishable chứ không phải secret.")

    # ---------------------------------------------------------- 7. RLS
    step(7, "RLS với publishable key")
    if "SUPABASE_PUBLISHABLE_KEY" not in keys:
        warn("bỏ qua (chưa cấu hình publishable key)")
    else:
        from db import get_client

        try:
            anon = get_client()
            r = anon.table("models").select("id", count="exact", head=True).execute()
            ok(f"publishable ĐỌC được models ({r.count} dòng) — đúng như policy")
        except Exception as e:
            bad(f"publishable không đọc được: {str(e)[:200]}",
                "Policy 'read models' chưa được tạo — chạy lại phần RLS trong 01_schema.sql")

        try:
            anon.table("models").insert(
                {"model_key": "__anon_probe__", "brand": "x", "model_name": "x",
                 "category": "naked", "match_status": "crawl_only"}
            ).execute()
            bad("publishable GHI ĐƯỢC — RLS đang hở, frontend sửa được dữ liệu!",
                "Kiểm tra lại: chỉ được có policy FOR SELECT, không có FOR INSERT/UPDATE.")
            sb.table("models").delete().eq("model_key", "__anon_probe__").execute()
        except Exception:
            ok("publishable KHÔNG ghi được — RLS đúng")

    # ---------------------------------------------------------- kết luận
    print("\n" + "=" * 62)
    if failures == 0:
        print(" TẤT CẢ ĐỀU PASS — chạy được: python scripts/pipeline/load_to_supabase.py")
    else:
        print(f" {failures} bước FAIL — sửa theo gợi ý ở trên rồi chạy lại.")
    print("=" * 62)
    return 0 if failures == 0 else 1


if __name__ == "__main__":
    sys.exit(main())