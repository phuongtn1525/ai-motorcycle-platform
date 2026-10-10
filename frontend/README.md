# MotoVN — frontend

React + Vite + Tailwind v4, served in development by `server.ts` (Express + Vite middleware).

## Run locally

1. Install dependencies: `npm install`
2. Create `frontend/.env.local` from `.env.example` (Supabase URL + **publishable** key only).
3. Start the RAG backend from the repo root (needed by `/consultant`):
   `venv/Scripts/python -m uvicorn backend.main:app --port 8000`
4. Start the app: `npm run dev` → http://localhost:3000

`server.ts` forwards every `/api/*` request to the FastAPI backend (`RAG_API_URL`, default
`http://127.0.0.1:8000`). The browser never calls Gemini and never sees the Gemini key, which
lives only in the root `.env`.
