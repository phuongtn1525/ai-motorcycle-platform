# Equipment pilot: does standard equipment explain the price the specifications cannot?

*Started 2026-10-14. A one-day, hand-entered pilot before any scraper is extended.*

## Why

The valuation model (notebook 03) prices a bike from five specifications and is off by
98 M VND on average. Its largest misses are bikes that share an engine with a cheaper sibling:
BMW F 900 XR against F 900 R (+130 M), Tracer 9 GT against Tracer 9, Tiger 900 GT Pro against
GT, the three Harley-Davidson CVO variants. Notebook 01 (Table 1.4) counts 22 models in 11
groups with an identical specification sheet and different prices. The difference is equipment
and positioning, and the database holds no equipment at all. The AI consultant has started to
fill that gap from its own knowledge (smoke test of 2026-10-14: heated grips and cruise control
credited to a bike without any such field in the data), which is the wrong way round.

The pilot asks, with hand-entered data for 50–90 models: **does the count of standard
equipment items move with the valuation residual, and does the price gap inside a sibling
pair follow the equipment gap?** If yes, equipment is worth crawling for all 15 brands and can
become ML part 3; if no, it goes into the report as future work with this evidence.

## The flags

Twelve items, chosen because every brand names them in its own words and buyers ask for them.
Each is **tri-state**: `yes`, `no`, `ns` (not stated). The three values mean different things
and must not be collapsed:

| Flag | `yes` when the official page states, as standard equipment, … |
|---|---|
| `riding_modes` | selectable engine or riding modes (Rain, Road, Sport, user modes…) |
| `traction_control` | traction control of any kind (TC, DTC, ASC, HSTC, "kiểm soát lực kéo") |
| `cornering_abs` | lean-sensitive ABS or TC via an IMU (Cornering ABS, ABS Pro, "ABS vào cua") |
| `quickshifter` | a quickshifter, up only or up/down (Quick Shift, DQS, Shift Assist) |
| `cruise_control` | cruise control, mechanical or electronic |
| `tft_display` | a colour TFT instrument screen (an LCD is `no`) |
| `connectivity` | phone pairing: Bluetooth app, turn-by-turn navigation on the screen, Honda RoadSync, My Triumph, BMW Connectivity |
| `electronic_suspension` | semi-active or electronically adjusted suspension (DDS, Dynamic ESA, Skyhook, Showa EERA) |
| `heated_grips` | heated grips |
| `keyless` | keyless ignition / Smart Key |
| `luggage_included` | panniers or a top case delivered with the bike at the listed price |
| `tpms` | tyre pressure monitoring |

Coding rules:

- **`yes`** only when the page the bike's specifications came from (`equipment_source_url`,
  prefilled) or that brand's official Vietnamese spec sheet in `data/specs/` states the item as
  standard. A photo, an accessory catalogue or a review is not a source.
- **`no`** when the item is listed as optional, as an accessory or as belonging to a higher
  trim only, or when the page has a full equipment table (BMW, Ducati) that omits it. Write
  "optional" in `notes` in the first case.
- **`ns`** when the page says nothing. This is the honest value for most Honda and Yamaha
  pages, which list specifications but not equipment. `ns` is never counted as `no`.
- Leave a cell empty only while the row is unfinished; `checked_on` (YYYY-MM-DD) marks a
  finished row.
- If the source used is the PDF sheet rather than the page, write `spec sheet` in `notes`.

## The sample

`data/equipment/pilot_equipment.csv` lists 93 models of the market population with a
`priority` column:

| Priority | Rows | Who |
|---|---|---|
| 1 | 54 | the 22 models in identical-specification groups (`twin_group`) and every BMW, Ducati, Triumph and Honda model that shares its engine and model line with a sibling (`family_id`: F 900 R / XR, Tiger 900 GT / GT Pro / Rally Pro, R 18 family, Hypermotard 950 / RVE / SP, Africa Twin standard / Adventure Sports …) — the pairs where equipment is the only thing left to explain the price |
| 2 | 14 | the remaining BMW and Ducati models, whose pages carry a real equipment table |
| 3 | 25 | the remaining Triumph and Honda models, if time allows |

Priority 1 alone answers the two questions above and is the 50-model target; 1 + 2 is 68.
`price_m` and `price_residual_pct` are copied from the database on 2026-10-14 for
convenience and are not to be edited; the analysis re-reads them from Supabase.

## Where to type

`data/equipment/pilot_equipment.xlsx` is the entry workbook, built from the CSV by
`scripts/equipment/make_equipment_workbook.py`: sheet **Entry** has one row per model with the twelve
flag cells restricted to `yes` / `no` / `ns` by a drop-down, the source page as a clickable
link, the header and the identity columns frozen, and priority-1 rows tinted; sheet **Flags**
repeats the definitions with the words to look for on English and Vietnamese pages; sheet
**Rules** repeats the coding rules. The checker reads the workbook when it exists, so the CSV
stays the untouched template. Do not re-run the workbook script once entry has started: it
overwrites the file.

## Checking and analysing

`scripts/equipment/equipment_pilot_check.py` validates the file (allowed values, a source and a date on
every finished row), prints the progress per priority, and once at least 25 rows are finished
reports:

1. Spearman correlation between the number of `yes` flags and `price_residual_pct` (finished
   rows with a listed price);
2. for every twin group and sibling family with two or more finished rows, the price gap next
   to the equipment gap (count of `yes` in the dearer model minus the cheaper one);
3. which flags are `ns` most often, which says how much a full crawl could even recover.

Decision rule, agreed in advance: if the correlation in (1) is at least 0.3 **and** in (2) the
dearer model has more equipment in at least two of three pairs, the crawl is worth building and
`equip_*` columns (tri-state text, plus one `equipment_source_url`) go into `models` by a new
migration. Otherwise the pilot is reported as a negative result and equipment stays future
work.

## What this is not

- Not a data source for the website until the crawl exists: nothing from the CSV is loaded
  into Supabase during the pilot.
- Not a quality judgement on a bike. "Fewer flags" means less listed equipment, which may be a
  choice (retro bikes) rather than a shortfall.
