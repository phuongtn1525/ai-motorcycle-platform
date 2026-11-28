# Elarus

Buying a big motorcycle in Vietnam means visiting a dozen distributor websites, each with its own
way of listing prices and specifications, and some that only say "Liên hệ" (contact us). Elarus
puts all of that in one place. It collects the official listed prices and specifications of every
bike of 200 cc and above sold through the official distributors, follows how those prices move
over time, and helps a buyer narrow the choice down, either by comparing bikes side by side or by
describing what they need to an AI consultant.

This is my capstone project for COMP1682.1.

## What you can do with it

- Browse 212 models from 15 brands, filter them by brand, segment or price, and open any of them
  to see its specifications, standard equipment, price history and the bikes it competes with.
- Put up to three bikes next to each other. The comparison shows where they differ, how their
  prices have moved, and whether each one is priced high or low for what its engine and chassis
  offer.
- Read the market as a whole: what each segment costs, which bikes sit in which price tier, and
  which prices changed during the months I followed them.
- Tell the AI consultant, in Vietnamese or English, what you are looking for ("mới chơi, cao 1m60,
  đi phố, dưới 200 triệu") and get a short list with the reasons behind each choice.

The site is bilingual and reads like a printed price guide rather than a sales page.

## How it works

A crawler, kept in a separate repository, reads the distributors' pages and writes two files: one
row per model, and every price it has seen with the date. The scripts here clean those files and
load them into a Supabase database. Four notebooks then analyse the data: how I prepared it, what
the market looks like, how the bikes group into price tiers, and how far each price sits from what
its specifications would suggest. The tiers and valuations go back into the database, where the
React website reads them.

The AI consultant does not let the language model roam freely. A plain Python step first picks
the fifteen bikes that best fit the buyer's budget, purpose and experience. The model (Gemini on
the website) only chooses among those and explains its choice, and every price and number shown on
a recommendation comes from the database rather than from the model's text. A sentence that claims
equipment my register does not list for that bike is removed before the answer is shown.

One question goes outside the database: what servicing a bike costs. The consultant then searches the
web for that one bike, using its catalogue name rather than the buyer's words, and shows the answer
with its sources, marked as not checked by me.

More detail: [docs/architecture.md](docs/architecture.md) for how the parts fit together, and
[docs/erd.md](docs/erd.md) for the database.

## What I found

- Specifications explain most of a bike's price. Torque follows price more closely than anything
  else, and only touring bikes stand apart as a segment; the other six segments overlap.
- Prices barely moved between June and October 2026. Seven of the 145 bikes I could follow changed
  price, and every change was an increase.
- A model built from five specifications predicts a price to within about 96 million VND on
  average, roughly a fifth of the median price. That is good enough to say which bikes cost more or
  less than their hardware suggests, but not to price a single bike.
- In my tests the consultant never recommended a bike that is not in the database, and 97 to 100 %
  of the numbers it wrote matched the database. Comparing it with the same model working without
  the database showed what the data add: without them the model suggested bikes not sold here and
  gave a price for only 4 of 33 picks.

The notebooks in [notebooks/](notebooks/) tell the full story, and the evaluation reports are in
[docs/](docs/).

## Limits worth knowing

The data are frozen at my crawl of 30 October 2026. Specifications are kept exactly as the
Vietnamese pages publish them, even where a manufacturer prints a different figure; I checked the
doubtful ones by hand and listed them in [docs/spec_verification.md](docs/spec_verification.md).
Standard equipment comes from my own register, which describes some brands in far more detail than
others, so an item it does not mention is shown as "not mentioned", never as missing. The site runs
on my machine and is not deployed.

## Running it locally

You need Python 3, Node.js, a Supabase project with the schema in `sql/`, and a Gemini API key.

1. Create the Python environment at the repository root and install the packages:
   `python -m venv venv`, then `venv/Scripts/python -m pip install -r requirements.txt`.
2. Copy `.env.example` to `.env` and fill in the Supabase URL and keys and the Gemini key. An
   Anthropic key is only needed for the evaluation runs on Claude.
3. Copy `frontend/.env.example` to `frontend/.env.local` with the Supabase URL and the
   publishable key. Nothing else goes there: everything in the frontend ends up in the browser.
4. Install the frontend: `cd frontend && npm install`.

Then start the two parts:

```bash
# the AI consultant's backend, from the repository root
venv/Scripts/python -m uvicorn backend.main:app --port 8000
# the website, from frontend/  ->  http://localhost:3000
npm run dev
```

The browsing pages only need the database; the backend is for the consultant. On the free Gemini
tier each model allows about 20 requests a day and every question uses two, so I avoid running the
evaluation on a day I want to show the consultant live.

## Checking that it still works

```bash
# offline tests of the retrieval and the safeguards, no API calls
venv/Scripts/python -m unittest discover -s backend/tests -t .
# the consultant on 12 fixed scenarios, on Gemini or on Claude
venv/Scripts/python -m backend.eval_rag
LLM_PROVIDER=anthropic venv/Scripts/python -m backend.eval_rag
# what retrieval and the language model each contribute (Claude)
LLM_PROVIDER=anthropic venv/Scripts/python -m backend.ablation_rag
# how much the candidates depend on the retrieval weights, no API calls
venv/Scripts/python -m backend.sensitivity_retrieval
# every page at four widths and in both languages, with the site running
venv/Scripts/python scripts/checks/site_check.py
# the frontend's types and production build, from frontend/
npx tsc --noEmit && npx vite build
```

Each command writes its report to `docs/`.

## A few rules the data follow

A price is the official listed price, VAT included, before registration fees and promotions.
"Liên hệ" is kept as an answer, not treated as a missing price. A value that cannot be read
reliably stays empty: nothing in the dataset is estimated or filled in by guesswork.
