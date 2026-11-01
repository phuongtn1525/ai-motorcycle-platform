# Mobile layout check (2026-10-14)

Every page of the site captured at 375 × 812 (phone) and 768 × 1024 (tablet) with
`scripts/checks/mobile_check.py` (Playwright, headless Chromium, device scale 2), before and after the
fixes below. The script also measures whether the document is wider than the viewport and
lists any element that sticks out past the right edge outside a container that scrolls
sideways on purpose. Both runs reported no page-level overflow; the problems were inside the
containers and visible only in the pictures.

| File | Page |
|---|---|
| `home_*.png`, `menu_375.png` | home page; the phone menu opened |
| `catalog_cards_*.png`, `catalog_table_*.png` | catalogue in its two views |
| `bike_*.png` | bike page (Honda CB650R 2026) |
| `compare_*.png` | comparison of three bikes |
| `market_*.png`, `consultant_*.png`, `not_found_*.png` | market, bike advisor (backend offline), 404 |

## Fixed

1. **Comparison, tablet (768 px):** the three-bike grid was 728 px wide (140 + 3 × 180 + gaps)
   in a 704 px content box, so the third bike's name and its remove button were cut off. The
   columns are now 130 + 3 × 170, 688 px, and fit.
2. **Comparison, phone (375 px):** the grid scrolls sideways, as intended, but the row labels
   scrolled away with it, so a reader two bikes in could not tell which row they were looking
   at. The label cell is now `position: sticky` on the left; the zebra rows use a solid
   background so the sticky cell covers what scrolls under it. A one-line hint above the grid
   (phone only) says that it scrolls.
3. **Comparison, phone:** the footnote (price note, meaning of green values) sat inside the
   scrolling box and was cut mid-sentence. It now sits below the box at full width.
4. **Home page, phone:** the prices-by-segment table had a 560 px minimum width and scrolled
   although its five columns are short. The minimum width is gone and the cell padding is
   tighter on phones; all five columns fit in 343 px, the segment name may wrap.

## Checked and left as they are

- The catalogue table view keeps its 980 px minimum width and scrolls sideways; the card
  view is the default on every width and needs no scrolling.
- The "priced low for their specs" table on the home page scrolls sideways on a phone (model
  names are long); the first two columns stay readable.
- The bike page stacks name → image → spec sheet on a phone, two columns from 1024 px.
- The chat box of the advisor keeps its fixed height and scrolls inside.

## Re-running

```bash
cd frontend && npm run dev          # http://127.0.0.1:3000
venv/Scripts/python scripts/checks/mobile_check.py --out docs/mobile_check/after
```

The first run needs `venv/Scripts/python -m pip install playwright` and
`venv/Scripts/python -m playwright install chromium`.
