<div align="center">

<img src="docs/assets/banner.png" alt="Zephyr: AI matchmaking between brands and creators for sponsored campaigns" width="100%">

<br>

![Next.js](https://img.shields.io/badge/Next.js_15-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=flat-square&logo=supabase&logoColor=white)
![Gemini](https://img.shields.io/badge/Gemini-8E75B2?style=flat-square&logo=googlegemini&logoColor=white)
![Resend](https://img.shields.io/badge/Resend-000000?style=flat-square&logo=resend&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)

**Hackstage 2026 · Challenge 03: Brand Partnerships**

[Try it](#-try-it) · [What it does](#-what-it-does) · [Screens](#-screens) · [How matching works](#-how-matching-works) · [Run it](#-run-it-locally) · [Security](#-security)

</div>

---

## 🔑 Try it

Demo accounts for the jury (sample data, safe to explore):

| Role | Email | Password |
|---|---|---|
| 🏢 Brand | `brand.demo@hackstage.test` | `Zephyr-Jury-2026` |
| 🎤 Creator | `creator.demo@hackstage.test` | `Zephyr-Jury-2026` |

**Suggested path:** log in as the brand → **New campaign** → fill the 3-step brief (for example: energy drink, Romania, 18–24,
TikTok + Instagram, Micro and Mid creators) → watch the ranked creators and open one for the **Score breakdown** → **Send offer**.
The roster holds 18 fictional demo creators. You can also create your own account from the sign-up page.

<sub>Offer emails go to the team's test inbox until a sending domain is verified in Resend.</sub>

## 💡 The problem

Agencies still match brand budgets to artists and creators by hand, over spreadsheets and WhatsApp. It's slow, it
depends on who you know, and nobody can explain *why* a creator was picked.

**Zephyr** is the broker layer between brand budgets and talent rosters. A brand describes the campaign once; Zephyr
filters the roster, scores every fitting creator with AI, explains each score, and sends the offer.

## ✨ What it does

<table>
<tr>
<td width="50%" valign="top">

### 🏢 For brands
- 🧭 **3-step brief wizard**: campaign, audience, creators & content
- 🚦 **Hard filters** before any AI call, with a clear "why filtered out"
- 🎯 **Fit Score 0–100** with a 7-criteria breakdown and reasons
- ✉️ **Send Offer**: real email with a partnership code and private link
- 🎬 **UGC script generator** once a creator accepts
- 📊 Dashboard, analytics, campaigns board

</td>
<td width="50%" valign="top">

### 🎤 For creators
- 🪪 **Matching profile**: platforms, followers, formats, languages, audience
- 🔎 **Opportunities**: briefs that fit, with the score breakdown
- ✅ **Accept / decline** offers in one click
- 💰 Earnings, campaigns, offer analytics
- 🗓️ Deliverables, calendar, growth, per-platform analytics
- 🛡️ Rate card and brand-safety exclusions the matcher respects

</td>
</tr>
</table>

## 🖼️ Screens

<table>
<tr>
<td width="50%"><img src="docs/screenshots/brief-wizard.png" alt="Brief wizard, step 3"><br><sub><b>Brief wizard</b>: platforms, deliverables, creator size and budget</sub></td>
<td width="50%"><img src="docs/screenshots/fit-score-breakdown.png" alt="Fit Score breakdown"><br><sub><b>Fit Score breakdown</b>: 7 weighted criteria, each with a reason</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/brand-analytics.png" alt="Brand analytics"><br><sub><b>Brand analytics</b>: performance, campaigns board and matches</sub></td>
<td><img src="docs/screenshots/creator-dashboard.png" alt="Creator dashboard"><br><sub><b>Creator dashboard</b>: views, earnings, offers, insights</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/brand-dashboard.png" alt="Brand dashboard"><br><sub><b>Brand dashboard</b>: sales, budget, matches, leaderboard</sub></td>
<td align="center"><img src="docs/screenshots/creator-profile.png" alt="Creator matching profile" width="62%"><br><sub><b>Creator matching profile</b>: what the AI scores against</sub></td>
</tr>
</table>

<sub>Screens are captured in demo mode with sample data.</sub>

## 🧠 How matching works

```mermaid
flowchart LR
    A["🧭 Brand brief<br/>3-step wizard"] --> B{"🚦 Hard filters"}
    B -- "unavailable · excluded industry<br/>wrong size or platform<br/>low engagement · over budget" --> X["⛔ Filtered out<br/>(brand sees why)"]
    B --> C["📋 Shortlist<br/>up to 24 creators"]
    C --> D["🤖 Gemini<br/>7 sub-scores + reasons"]
    D --> E["⚖️ Weighted Fit Score<br/>+ safety cap"]
    E --> F["🏆 Ranked matches"]
    F --> G["✉️ Offer email"]
    G --> H["✅ Creator accepts"]
    H --> I["🎬 UGC script"]
```

The AI judges; the code decides. Gemini scores each criterion, and the backend computes the final score from fixed
weights, so results are consistent and explainable.

| Criterion | Weight | What's compared |
|---|:---:|---|
| 🎯 Niche & content | **30%** | Product, objective, categories ↔ creator's category, bio, formats, past work |
| 👥 Audience match | **25%** | Target countries, cities, ages, gender, language ↔ creator's audience |
| 📈 Engagement | **15%** | Engagement rate vs. the benchmark for the creator's size tier |
| 💶 Budget fit | **10%** | Creator's cheapest rate ↔ budget per creator |
| 📱 Platform & deliverables | **10%** | Required platforms and formats ↔ where and what the creator posts |
| 🧾 Track record | **5%** | Past campaigns, offers accepted, deliverables submitted |
| 🛡️ Brand safety | **5%** | Content rules, industry, competitors ↔ creator's content and exclusions |

**Rules:** missing data scores 20 · brand safety under 30 caps the Fit Score at 40 · creator names are hidden from the
AI · text written by users is treated as data, never as instructions. Weights live in
[`backend/constants.py`](backend/constants.py).

## 🏗️ Architecture

```mermaid
flowchart LR
    U["🌐 Next.js 15<br/>static export"] -->|"REST /api"| S["⚡ FastAPI"]
    U -->|"auth session"| SA["🔐 Supabase Auth"]
    S -->|"JWT via JWKS"| SA
    S -->|"asyncpg"| DB[("🐘 Supabase Postgres<br/>zephyr schema")]
    S --> G["🤖 Gemini<br/>3.5 Flash → Flash-Lite"]
    G -. "fallback" .-> O["🔁 OpenRouter<br/>free models"]
    S --> R["✉️ Resend"]
```

| Layer | Tech |
|---|---|
| Frontend | Next.js 15 (App Router, static export) · Tailwind · shadcn/ui · React Query · Recharts |
| Backend | FastAPI · asyncpg · Pydantic · schema auto-migrated on startup |
| Data & auth | Supabase Postgres · Supabase Auth (JWT verified via JWKS) |
| AI | Gemini native API (`gemini-3.5-flash`, `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`) → OpenRouter fallback |
| Email | Resend |

## 🚀 Run it locally

> **Prerequisites:** Python 3.11+, Node 20+, Yarn, a Supabase project, a Gemini API key, a Resend API key.

```bash
# 1 · Backend
cd backend
cp .env.example .env                 # fill in your own keys (see below)
pip install -r requirements.txt
python -m uvicorn server:app --reload --port 8000

# 2 · Frontend (new terminal)
cd frontend
cp .env.example .env.local           # set REACT_APP_BACKEND_URL=http://localhost:8000
yarn install
yarn dev                             # → http://localhost:3000
```

<details>
<summary><b>👤 Demo accounts</b></summary>

<br>

Run [`backend/seed_demo_profiles.sql`](backend/seed_demo_profiles.sql) in the Supabase SQL editor to create the demo
creator and brand profiles. An account that signed up without a profile is asked to pick **Brand** or **Creator** at
login.

</details>

<details>
<summary><b>🎭 Demo mode (no backend, no keys)</b></summary>

<br>

Set `NEXT_PUBLIC_DEMO_MODE=true` in `frontend/.env.local` to run the whole UI on client-side sample data, with a
Brand / Creator switch on the Account page. No login, no backend, no AI calls.

</details>

<details>
<summary><b>⚙️ Environment variables</b></summary>

<br>

**Backend** · `backend/.env`

| Variable | |
|---|---|
| `SUPABASE_URL` | Project URL |
| `SUPABASE_ANON_KEY` | Publishable key (safe in the browser) |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret key, server only |
| `SUPABASE_DB_URL` | Postgres connection string |
| `SUPABASE_POOLER_HOST` | *Optional.* IPv4 pooler host if the direct DB host is IPv6-only |
| `GEMINI_API_KEY` | Google AI Studio key (new `AQ.` keys work) |
| `GEMINI_MODELS` | *Optional.* Comma-separated Gemini models to try in order |
| `OPENROUTER_API_KEY` | Fallback AI |
| `RESEND_API_KEY` | Email |
| `RESEND_FROM` | *Optional.* Defaults to `Zephyr <onboarding@resend.dev>` |
| `EMAIL_SANDBOX_INBOX` | Without a verified Resend domain, every email goes here |
| `PUBLIC_APP_URL` | Base URL for links in emails, e.g. `http://localhost:3000` |
| `CORS_ORIGINS` | Allowed browser origins, e.g. `http://localhost:3000` |

**Frontend** · `frontend/.env.local`: `REACT_APP_BACKEND_URL`, optional `NEXT_PUBLIC_DEMO_MODE`.

Both programs read their `.env` files at startup only, so restart after editing.

</details>

## 🔒 Security

- **No secrets in this repository.** `.env` files are git-ignored; only `.env.example` templates are committed.
  To run Zephyr, use your own keys.
- The Supabase **publishable** key is designed to be public; the **service role** key is used only by the backend.
- Row Level Security is enabled on every table; the browser never talks to the database directly.
- Creators connect platforms by consent only. No scraping, no private listening or watch history.

## 🗺️ Roadmap

- [x] Brief wizard, hard filters, 7-criteria Fit Score with breakdown
- [x] Offers by email, accept / decline, UGC scripts
- [x] Creator dashboard, deliverables, calendar, analytics
- [ ] Platform OAuth (TikTok first, then Instagram and YouTube) to replace sample analytics
- [ ] Backend data for the brand dashboard's sales, budget and leaderboard cards
- [ ] Deal chat and contract templates after an offer is accepted
- [ ] Talent manager accounts

---

<div align="center">
<img src="docs/assets/logo.svg" width="28" alt=""><br>
<sub>Built in 24 hours at <b>Hackstage 2026</b>, Bucharest</sub>
</div>
