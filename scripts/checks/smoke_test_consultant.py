"""End-to-end smoke test of the AI consultant page before a demo.

    venv/Scripts/python scripts/checks/smoke_test_consultant.py [--base http://127.0.0.1:3000] [--out docs/smoke_test]

Needs the frontend (npm run dev) and the FastAPI backend (uvicorn backend.main:app --port 8000)
running, and Playwright with Chromium in the venv. It asks one English and one Vietnamese
question through the real page (two Gemini calls each, so four requests of the daily free-tier
quota), waits for the answers, then opens the bike page of the first recommendation and the
comparison of the top three. Screenshots go to the output folder and a Markdown log of the
questions, answers, recommendations and any error is written to <out>/../smoke_test.md.
"""
import argparse
import datetime as dt
import json
import sys
import time
import urllib.request
from pathlib import Path

from playwright.sync_api import TimeoutError as PwTimeout, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
QUESTIONS = [
    ("en", "I have a budget of 350 million VND. I ride in the city on weekdays and do a 200 km trip "
           "about once a month. Two years on a 150 cc scooter, 1.72 m tall. What should I look at?"),
    ("vi", "Ngân sách khoảng 600 triệu, mình đã chạy phân khối lớn 4 năm, muốn một chiếc đi tour xa "
           "có chở thêm người, cao 1m75. Gợi ý giúp mình."),
]
ANSWER_TIMEOUT_MS = 120_000

READ_LAST_ANSWER = """
() => {
  const blocks = [...document.querySelectorAll('[data-msg]')];
  const last = blocks[blocks.length - 1];
  const isError = !!last.querySelector('.text-danger-zone');
  const reply = (last.querySelector('.whitespace-pre-wrap') || last).innerText;
  const recs = [...last.querySelectorAll('a[href^="/bike/"]')].map(a => ({
    key: a.getAttribute('href').replace('/bike/', ''), name: a.innerText.trim(),
    row: a.closest('.py-5') ? a.closest('.py-5').innerText : ''
  }));
  const compare = last.querySelector('a[href^="/compare?bikes="]');
  return {isError, reply, recs, compare: compare ? compare.getAttribute('href') : null};
}
"""


def health(base: str) -> dict:
    try:
        with urllib.request.urlopen(base + "/api/health", timeout=10) as r:
            return json.load(r)
    except Exception as e:  # the frontend proxy answers 503 when the backend is down
        return {"error": str(e)}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://127.0.0.1:3000")
    ap.add_argument("--out", default=str(ROOT / "docs" / "smoke_test"))
    args = ap.parse_args()
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    log = [f"# AI consultant smoke test", "",
           f"Run on {dt.datetime.now():%Y-%m-%d %H:%M} against `{args.base}` with "
           f"`scripts/checks/smoke_test_consultant.py` (Playwright, headless Chromium, 1280 × 900).", ""]
    h = health(args.base)
    log += [f"`/api/health`: `{json.dumps(h, ensure_ascii=False)}`", ""]
    if "error" in h:
        log += ["**The backend is not reachable; stopping.**"]
        (out.parent / "smoke_test.md").write_text("\n".join(log) + "\n", encoding="utf-8")
        print("\n".join(log))
        return 1

    errors = 0
    first_rec, compare_href = None, None
    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(viewport={"width": 1280, "height": 900})
        page = ctx.new_page()
        console_errors, api = [], []
        page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)

        def on_response(resp):
            # which Gemini model answered and whether any pick was dropped (not in the candidates)
            if resp.url.endswith("/api/recommend"):
                try:
                    body = resp.json()
                    api.append({"status": resp.status, "model": body.get("model"),
                                "dropped": body.get("dropped_picks"), "candidates": body.get("candidates_considered")})
                except Exception:
                    api.append({"status": resp.status})
        page.on("response", on_response)
        page.goto(args.base + "/consultant", wait_until="networkidle")

        for i, (lang, question) in enumerate(QUESTIONS, start=1):
            # the site language sets the answer language; the switch is the EN | VN group in the header
            page.click(f"button[lang='{lang}']")
            page.wait_for_timeout(400)
            before = page.locator("[data-msg]").count()
            page.fill("textarea", question)
            page.click("button[aria-label='Send'], button[aria-label='Gửi']")
            t0 = time.time()
            try:
                page.wait_for_function("n => document.querySelectorAll('[data-msg]').length >= n", arg=before + 2,
                                       timeout=ANSWER_TIMEOUT_MS)
                page.wait_for_timeout(500)
            except PwTimeout:
                errors += 1
                log += [f"## Question {i} ({lang})", "", f"> {question}", "",
                        f"**No answer within {ANSWER_TIMEOUT_MS // 1000} s.**", ""]
                page.screenshot(path=str(out / f"q{i}_{lang}_timeout.png"), full_page=True)
                continue
            latency = time.time() - t0
            a = page.evaluate(READ_LAST_ANSWER)
            page.screenshot(path=str(out / f"q{i}_{lang}.png"), full_page=True)
            meta = api[-1] if api else {}
            log += [f"## Question {i} ({lang})", "", f"> {question}", "",
                    f"Answered in {latency:.1f} s · {len(a['recs'])} recommendation(s)"
                    + (f" · model `{meta.get('model')}` · {meta.get('candidates')} candidates" if meta.get("model") else "")
                    + (f" · **dropped picks {meta['dropped']}**" if meta.get("dropped") else "")
                    + (" · **error message shown**" if a["isError"] else ""), "",
                    "**Reply**", "", *[f"> {line}" for line in a["reply"].splitlines() if line.strip()], ""]
            if a["isError"]:
                errors += 1
            for n, r in enumerate(a["recs"], start=1):
                lines = [l.strip() for l in r["row"].splitlines() if l.strip()]
                log += [f"{n}. **{r['name']}** (`{r['key']}`)"] + [f"   - {l}" for l in lines[1:]]
            log.append("")
            if a["recs"] and first_rec is None:
                first_rec, compare_href = a["recs"][0], a["compare"]

        # follow the links a visitor would click next
        if first_rec:
            page.goto(f"{args.base}/bike/{first_rec['key']}", wait_until="networkidle")
            page.wait_for_timeout(800)
            page.screenshot(path=str(out / "bike_page.png"), full_page=True)
            title = page.locator("h1").first.inner_text()
            has_price = page.get_by_text("Listed price").count() + page.get_by_text("Giá niêm yết").count() > 0
            log += ["## Bike page of the first recommendation", "",
                    f"`/bike/{first_rec['key']}` → h1 “{title}”" + ("" if has_price else " · **price block missing**"), ""]
            if "not found" in title.lower() or "không tìm thấy" in title.lower():
                errors += 1
        if compare_href:
            page.goto(args.base + compare_href, wait_until="networkidle")
            page.wait_for_timeout(800)
            page.screenshot(path=str(out / "compare_page.png"), full_page=True)
            n_cards = page.locator("a[href^='/bike/'] >> xpath=ancestor::div[contains(@class,'relative')]").count()
            names = page.locator("h3 a[href^='/bike/']").all_inner_texts()
            log += ["## Comparison of the recommended bikes", "",
                    f"`{compare_href}` → {len(names)} bike(s) in the header: " + ", ".join(names), ""]
            if len(names) < 2:
                errors += 1
        browser.close()

    if console_errors:
        log += ["## Browser console errors", ""] + [f"- `{e[:200]}`" for e in console_errors[:10]] + [""]
    log += ["## Result", "", f"**{errors} problem(s)** found." if errors else "**No problems found.**"]
    (out.parent / "smoke_test.md").write_text("\n".join(log) + "\n", encoding="utf-8")
    print("\n".join(log))
    return 1 if errors else 0


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main())
