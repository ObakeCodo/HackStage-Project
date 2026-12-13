# Zephyr

AI-powered B2B matchmaking between brands and creators (artists and content creators) for sponsored campaigns.
Built for Hackstage Challenge 03: Brand Partnerships.

A brand writes a campaign brief. Zephyr filters the creator roster, has Gemini score every remaining creator on
7 criteria, ranks them with a Fit Score from 0 to 100 and explains why. The brand sends an offer by email, the creator
accepts or declines, and the brand can generate a UGC script for the campaign.

## What it does

### Brand accounts
- **3-step campaign brief wizard**
  1. Campaign: name, product and campaign description, objective, main and related categories, industry, dates.
  2. Audience: target countries and cities, age ranges, gender split, content language.
  3. Creators & content: platforms, deliverables per creator, creator size tiers, total budget, creators wanted.
     Optional: budget per creator, minimum engagement rate, paid ads (Spark / Partnership codes), competitor
     exclusivity, content rules, must-haves.
- **Hard filters before any AI call.** Creators are removed if they are unavailable, exclude the brand's industry,
  fall outside the chosen size tiers, are not on a required platform, are below the minimum engagement rate, or
  charge more than 1.5x the budget per creator. Missing data never removes a creator. The brand sees how many were
  filtered out and why.
- **AI Fit Score with a breakdown.** Each match shows the 7 sub-scores and a reason for each.
- **Offers by email** with a partnership code and a private vault link (Resend).
- **UGC script generator**: a 4-part script (hook, two scenes, call to action) once a creator accepts.
- Dashboard (sales, budget, active matches, campaigns, creators leaderboard), Analytics with embedded Campaigns and
  Matches boards, and an industry field on the Account page.

### Creator accounts
- **Matching profile**: category, audience size, engagement rate, platforms with follower counts, content formats,
  languages, and audience (countries, age ranges, gender split; self-reported until accounts are connected).
- **Opportunities**: briefs that fit the creator, with the Fit Score breakdown and accept / decline.
- **Dashboard**: earnings, a Campaigns card (Active, Past, Offers received, offer analytics), posts analytics and
  insight cards (posts, audience, payments, rate card, brand interest, deliverables, brand safety).
- **Work and Insights pages**: Deliverables (submit post links), Calendar, Growth, and Analytics with a platform
  switcher.
- Rate card and brand-safety exclusions, both used by the matcher.

Figures with no data source yet (earnings, payments, posts, audience and growth for unconnected platforms) are
shown as clearly labelled sample data. Platform OAuth (TikTok, Instagram, YouTube) is not built yet.

## How the Fit Score works

1. The backend filters the roster (see hard filters above) and sends up to 24 creators to the AI, 4 per call.
2. Gemini scores each creator from 0 to 100 on 7 criteria, using every brief field and every creator field.
   Creator names are hidden, and text written by users is treated as data, not instructions.
3. The backend computes the final score from fixed weights:

   | Criterion | Weight |
   |---|---|
   | Niche and content fit | 30% |
   | Audience match | 25% |
   | Engagement quality | 15% |
   | Budget fit | 10% |
   | Platform and deliverable fit | 10% |
   | Track record | 5% |
   | Brand safety | 5% |

4. A criterion with no data scores 20. Brand safety under 30 caps the final score at 40.

Weights and thresholds live in `backend/constants.py`.

## Stack

- **Frontend**: Next.js 15 (App Router, static export), Tailwind, shadcn/ui, React Query, Supabase JS (auth session).
- **Backend**: FastAPI, asyncpg to Supabase Postgres (`zephyr` schema, migrated automatically on startup),
  Supabase Auth (JWT verified via JWKS).
- **AI**: Gemini (native API) first, then OpenRouter free models as a fallback. Default Gemini models:
  `gemini-3.5-flash`, `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`. Override with `GEMINI_MODELS`.
- **Email**: Resend.

## Run locally

```bash
# backend
cd backend
cp .env.example .env          # fill in the values (see below)
pip install -r requirements.txt
python -m uvicorn server:app --reload --port 8000

# frontend (new terminal)
cd frontend
cp .env.example .env.local    # then set REACT_APP_BACKEND_URL=http://localhost:8000
yarn install
yarn dev                      # http://localhost:3000
```

Both programs read their `.env` files only at startup. Restart them after editing.

### Demo accounts

Run `backend/seed_demo_profiles.sql` in the Supabase SQL editor to create the profiles for the demo creator and
brand accounts. An account that signed up without a profile is asked to finish setup (pick Brand or Creator) at
login.

### Demo mode (no backend)

Set `NEXT_PUBLIC_DEMO_MODE=true` in `frontend/.env.local` to run the whole frontend on client-side mock data with a
Brand / Creator switch on the Account page. No login, no backend, no AI calls. Leave it off for real testing.

## Environment variables

**Backend** (`backend/.env`):

| Variable | Notes |
|---|---|
| `SUPABASE_URL` | Project URL |
| `SUPABASE_ANON_KEY` | Publishable (or legacy anon) key |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret (or legacy service_role) key. Never expose it to the browser. |
| `SUPABASE_DB_URL` | Postgres connection string |
| `SUPABASE_POOLER_HOST` | Optional. IPv4 session pooler host when the direct DB host is IPv6-only. |
| `GEMINI_API_KEY` | Google AI Studio key. New `AQ.` keys work. |
| `GEMINI_MODELS` | Optional. Comma-separated Gemini models to try in order. |
| `OPENROUTER_API_KEY` | Fallback AI |
| `RESEND_API_KEY` | Email |
| `RESEND_FROM` | Optional. Defaults to `Zephyr <onboarding@resend.dev>`. |
| `EMAIL_SANDBOX_INBOX` | Your Resend account email (see below) |
| `PUBLIC_APP_URL` | Base URL for email links, e.g. `http://localhost:3000` |
| `CORS_ORIGINS` | Allowed browser origins, e.g. `http://localhost:3000` |

**Frontend** (`frontend/.env.local`): `REACT_APP_BACKEND_URL`, and optionally `NEXT_PUBLIC_DEMO_MODE`.

Never commit `.env` files. Both are in `.gitignore`.

## Email delivery note

Without a verified sending domain, Resend only delivers to the Resend account owner's inbox, so every email is routed
to `EMAIL_SANDBOX_INBOX`. After verifying a domain in Resend, set `RESEND_FROM` to an address on that domain and clear
`EMAIL_SANDBOX_INBOX` to email creators and brands directly.

## Known gaps

- The brand dashboard's Sales, Budget and Creators leaderboard cards need backend data that `/api/dashboard` does
  not return yet. They show sample figures in demo mode and stay empty with the real backend.
- Platform OAuth is not built; connected accounts and their analytics are labelled sample data.
- Talent manager accounts are planned for a later version.
