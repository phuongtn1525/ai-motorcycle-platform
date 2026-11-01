"""Screenshot every page of the site at phone and tablet widths and report horizontal overflow.

    venv/Scripts/python scripts/checks/mobile_check.py [--out docs/mobile_check/after] [--base http://127.0.0.1:3000]

Needs the frontend dev server (npm run dev in frontend/) and Playwright with Chromium
(`pip install playwright` then `python -m playwright install chromium`). The FastAPI backend is
optional: without it the home page shows the advisor as unavailable, which is a state worth
seeing too.

For each page and width the script saves a full-page PNG and prints whether the document is
wider than the viewport (page-level sideways scroll, which is a layout bug) and which elements
stick out past the right edge. Tables that scroll inside their own container on purpose
(catalogue table, comparison) do not count: only the document width is checked.
"""
import argparse
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
BIKE = "honda--cb650r--2026"
PAGES = {
    "home": "/",
    "catalog_cards": "/catalog",
    "catalog_table": "/catalog?view=table",
    "bike": f"/bike/{BIKE}",
    "compare": f"/compare?bikes={BIKE},kawasaki--z650--na,yamaha--mt-07-ban-tieu-chuan--2026",
    "market": "/market",
    "consultant": "/consultant",
    "not_found": "/no-such-page",
}
WIDTHS = {"375": (375, 812), "768": (768, 1024)}

OVERFLOW_JS = """
() => {
  const doc = document.documentElement;
  const vw = doc.clientWidth;
  const out = [];
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.right > vw + 1) {
      // skip children of an element that scrolls sideways on purpose
      let p = el.parentElement, inScroller = false;
      while (p && p !== document.body) {
        const o = getComputedStyle(p).overflowX;
        if (o === 'auto' || o === 'scroll' || o === 'hidden') { inScroller = true; break; }
        p = p.parentElement;
      }
      if (!inScroller) out.push({tag: el.tagName.toLowerCase(), cls: (el.className || '').toString().slice(0, 80), right: Math.round(r.right)});
    }
  }
  return {viewport: vw, document: doc.scrollWidth, body: document.body.scrollWidth, elements: out.slice(0, 8)};
}
"""


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://127.0.0.1:3000")
    ap.add_argument("--out", default=str(ROOT / "docs" / "mobile_check" / "after"))
    ap.add_argument("--lang", default="en", choices=["en", "vi"])
    args = ap.parse_args()
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)

    problems = 0
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for wname, (w, h) in WIDTHS.items():
            ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=2,
                                      is_mobile=(w < 500), has_touch=(w < 500))
            ctx.add_init_script(f"try {{ localStorage.setItem('elarus.lang', '{args.lang}'); }} catch (e) {{}}")
            page = ctx.new_page()
            for name, path in PAGES.items():
                page.goto(args.base + path, wait_until="networkidle")
                page.wait_for_timeout(600)          # recharts and lazy routes settle
                # the catalogue lists 180 bikes: a full-page capture would be 25,000 px tall, so only
                # the first screens are kept (enough to judge the filters and the list layout)
                clip = {"x": 0, "y": 0, "width": w, "height": 3 * h} if name.startswith("catalog") else None
                page.screenshot(path=str(out / f"{name}_{wname}.png"), full_page=True, clip=clip)
                r = page.evaluate(OVERFLOW_JS)
                flag = r["document"] > r["viewport"] or r["elements"]
                problems += bool(flag)
                print(f"{wname:>4} {name:15s} doc {r['document']:4d} / view {r['viewport']:4d}"
                      + ("  OVERFLOW " + "; ".join(f"<{e['tag']} .{e['cls']}> right={e['right']}" for e in r["elements"]) if flag else "  ok"))
                if name == "home" and w < 500:
                    # the phone menu: open it and capture the header area
                    page.click("button[aria-label='Open menu'], button[aria-label='Mở menu']")
                    page.wait_for_timeout(300)
                    page.screenshot(path=str(out / f"menu_{wname}.png"), full_page=False)
                    r = page.evaluate(OVERFLOW_JS)
                    if r["document"] > r["viewport"] or r["elements"]:
                        problems += 1
                        print(f"{wname:>4} {'menu':15s} OVERFLOW {r['elements']}")
                    else:
                        print(f"{wname:>4} {'menu':15s} ok")
            ctx.close()
        browser.close()
    print(f"{problems} page(s) with overflow; screenshots in {out}")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
