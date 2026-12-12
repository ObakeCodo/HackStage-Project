# Zephyr

B2B platform that matches brands and agencies with artists for sponsored campaigns.
Brands create a brief, get AI Fit Scores (0-100) for real artists who completed setup, send a partnership offer
(email with a ZPH code and a private vault link), and generate a 4-part UGC script once the artist accepts.

- Frontend: Next.js 15 (App Router, static export), Tailwind, shadcn/ui, React Query, Supabase JS (auth session)
- Backend: FastAPI, asyncpg -> Supabase Postgres (`zephyr` schema, auto-migrated on startup), Supabase Auth (JWT verified via JWKS)
- AI: Gemini (free tier) first, then OpenRouter free models as fallback
- Email: Resend

## Run locally

```bash
# backend
cd backend
cp .env.example .env          # fill in the values
pip install -r requirements.txt
uvicorn server:app --host 0.0.0.0 --port 8001 --reload

# frontend (new terminal)
cd frontend
cp .env.example .env.local    # REACT_APP_BACKEND_URL=http://localhost:8001
yarn install
yarn dev                      # http://localhost:3000
```

## Environment variables

Backend (`backend/.env`): `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_DB_URL`,
`SUPABASE_POOLER_HOST` (optional), `GEMINI_API_KEY`, `OPENROUTER_API_KEY`, `RESEND_API_KEY`, `RESEND_FROM` (optional),
`EMAIL_SANDBOX_INBOX`, `PUBLIC_APP_URL`, `CORS_ORIGINS`.

Frontend (`frontend/.env.local`): `REACT_APP_BACKEND_URL`.

## Email delivery note

Without a verified sending domain, Resend only delivers to the Resend account owner's inbox, so every email is routed
to `EMAIL_SANDBOX_INBOX`. After verifying a domain in Resend, set `RESEND_FROM` to an address on that domain and clear
`EMAIL_SANDBOX_INBOX` to email artists and brands directly.
