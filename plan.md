# Zephyr — plan.md

## 1) Objectives
- Deliver an end-to-end MVP for **brand ↔ artist matching** with a real DB-backed flow: brief creation → AI Fit Scores → match browsing → offer/campaign workflow → AI UGC script panel → **partnership code** + **live email (sandbox)** → **Vault accept/decline**.
- Match the **locked UI** from the provided composite reference sheets (each labeled panel is a separate screen/component), including **UPPERCASE** labels/pills, sidebar behavior, and the gold Fit Score badge.
- Enforce **role-based routing** server-side (Brand vs Artist). Vault is standalone and accessible only by tokenized link.
- Frontend focus (current phase): ship the reference-accurate UI in `/app/frontend` while preserving platform constraints (frontend calls backend at `REACT_APP_BACKEND_URL` + `/api`).
- Be explicit about email limitations: **Resend has no verified domain**, so delivery is restricted; all transactional emails are routed to the configured sandbox inbox (owner) until domain verification.

## 2) Implementation Steps

### Phase 1 — Core workflow POC (Isolation) ✅ COMPLETED
User stories:
1. As a developer, I can create a user via Supabase Admin API and sign in via password to obtain an access token.
2. As the backend, I can verify Supabase ES256 JWTs via JWKS and reject invalid/expired tokens.
3. As the backend, I can call OpenRouter with a 3-model fallback and always return JSON or an inline error payload.
4. As the backend, I can send a Resend email successfully using `onboarding@resend.dev`.
5. As the backend, I can connect to Supabase Postgres via a working pooler host and run scoped SQL.

Completed:
- Supabase Auth password login verified; JWT verification via JWKS working.
- Postgres connected through pooler; migrations + tables created under **`zephyr` schema**.
- OpenRouter fallback DeepSeek → Mistral → Claude implemented and returns valid JSON.
- Resend send accepted (HTTP 200) to allowed sandbox inbox (`carneala.edmond@gmail.com`) via `onboarding@resend.dev`.

Exit gate:
- `python tests/test_core.py auth llm email` (or equivalent smoke) is green for auth/llm/email send-accepted.

---

### Phase 2 — V1 App Development ✅ COMPLETED
User stories:
1. As a new user, I can sign up, select **Brand/Agency** or **Artist/Talent**, and immediately land on the correct dashboard.
2. As a brand, I can create a brief in a modal and see matches appear with Fit Scores.
3. As a brand, I can open a match drawer and send an offer that creates a partnership code and triggers an email.
4. As an artist, I can open my **Vault** link and accept/decline the partnership.
5. As any user, I see inline loading/error states (no full-page spinner), including LLM fallback failure banners.

#### Phase 2A — Backend (FastAPI, `/api`) ✅ COMPLETED (verified via scripted flow)
Implemented + verified:
- Config + auth
  - `GET /api/config` returns non-secret frontend config.
  - Supabase JWT verification; role guards enforce brand vs artist on endpoints.
  - **Profile caching** added; parallelized some high-latency queries (DB RTT ~220ms baseline).
- DB access
  - `asyncpg` pool connects using `SUPABASE_DB_URL` with pooler override.
  - Migrations run on startup; all Zephyr data lives in **`zephyr.*`**.
- Services
  - `ai_service.py`: Fit Score + UGC generation with fallback chain.
  - `email_service.py`: Resend send-only integration + safe-email guard.
  - Email routing respects sandbox limitation via `EMAIL_SANDBOX_INBOX`.
- Core API routes
  - Signup/login support (signup via backend + Supabase Auth).
  - `GET/PUT /api/me`, `/api/me/settings`, `/api/me/avatar`.
  - Artist onboarding `GET/PUT /api/artist/setup`.
  - `POST /api/briefs` creates brief + campaign + match rows; background scoring computes ~13 matches in ~6s.
  - `GET /api/matches`, `GET /api/matches/{id}`, rescore endpoints.
  - Offer flow: `/matches/{id}/offer` creates partnership code and triggers email send.
  - Vault flow: `GET /api/vault/{token}`, `POST /api/vault/{token}/respond` updates statuses and campaign.
  - UGC flow: generate + approve script (locked until offer accepted).
  - Dashboards + analytics derived from real data.

Backend tweaks (recent):
- Email links use the **host the request was served on** (never a caller-supplied Origin); PUBLIC_APP_URL fallback for internal calls.
- **No sample/mock data**: startup seeding removed (`seed.py` → `constants.py`, GENRES only); 12 sample rows deleted from `zephyr.profiles`. Matching uses only real artists who completed setup.
  - Vault link format: `/vault/?t=TOKEN`
  - Reset link format: `/reset-password/?token_hash=...&type=recovery`

Known limitation (must remain clearly stated):
- Resend domain not verified → delivery restricted; **emails routed to sandbox inbox**. API acceptance is not proof of inbox receipt.

#### Phase 2B — Frontend ✅ COMPLETED (testing agent iteration_1: backend 100%, frontend 2 bugs found+fixed; low-priority polish fixed)
Goal:
- Implement the locked UI screens in `/app/frontend` with pixel-close styling and live data from backend endpoints.

Current frontend direction:
- Convert `/app/frontend` from CRA-style scaffold to **Next.js 15 App Router (JS)** while maintaining platform routing/hosting.
- Build config:
  - `output: 'export'` + `trailingSlash: true`
  - Build should place static output in `build/` (copy `out/` → `build/`) to satisfy the hosting pipeline.
- Styling:
  - Tailwind + CSS variables for Zephyr tokens sampled from references.
  - Fonts: **Exo 2** (nav/headers/labels/buttons), **Inter** (body/data), **JetBrains Mono** (partnership code pill).
  - Tokens aligned to refs (examples): canvas `#0A0B0C`, sidebar `#14181B`, cards `#15191C/#181C1F`, drawer `#1A1E22`, soft green `#6A9C76`, bright green `#4CC274`, gold `#CFAD5A`.

Pages to implement (App Router):
- Public / no shell:
  - `/login` (tabs: Log in / Sign up)
  - `/forgot-password`
  - `/reset-password` (reads token_hash)
  - `/setup` (artist one-time setup)
  - `/vault` (reads `?t=` token)
- Authenticated with shell:
  - `/dashboard` (brand 2×2 bento as reference; artist one-row-of-four)
  - `/analytics` (brand only)
  - `/matches`
  - `/campaigns` (kanban)
  - `/account` (Profile / General settings tabs)

Core components (pixel-close):
- Shell + navigation
  - Sidebar (246px expanded / 66px collapsed), active pill highlight, bottom account badge popover
- UI primitives
  - `FitBadge`, `StatusPill`, `RolePill`, `InlineError`, `EmptyState`
- Flow components
  - `CreateBriefModal`
  - `MatchDrawer` (send offer + rescore)
  - `CampaignDrawer` (view + edit mode)
  - `UgcPanel` (regenerate + approve)

Data layer:
- React Query for server state.
- Supabase JS for client auth session; frontend sends `Authorization: Bearer <access_token>` to backend.

UI rules to enforce:
- **UPPERCASE** labels and pills (as in references).
- Gold used **only** for Fit Score badge and role pill.
- No glassmorphism/backdrop blur; opaque surfaces only.
- One small green glow per page only where specified.
- Drawer/popover motion under 300ms ease-out; drawers dock to right.

Conclude Phase 2:
- Frontend screens are wired to real backend endpoints and match references.
- Run one full E2E pass with testing agent: signup/login, role routing, brief→matches, drawers/modals, offer/email send accepted, vault accept/decline, UGC generation/approval, campaigns board, account settings.

---

### Phase 3 — Add missing MVP features + harden (after frontend lands)
User stories:
1. As a brand, I can see analytics derived from my briefs/matches/offers.
2. As an artist, I can complete setup and see improved Fit Scores.
3. As a brand, I can regenerate a UGC script and approve it, saving it to DB.
4. As a user, I can refresh safely and keep my session; role gates still apply.
5. (dropped — no mocked data)

Tasks (revised given current backend status):
- Frontend hardening:
  - Inline LLM failure banner with retry (no page-blocking error states).
  - Tighten loading microstates to match reference.
  - Ensure `data-testid` coverage across pages + components.
- Auth/session UX:
  - Route guards at page-level (client) plus backend enforcement already done.
  - Improve reset-password flow UX.
- Data: no seeding (user requires no mocked data). QA accounts in /app/memory/test_credentials.md.
- Performance:
  - Continue parallelizing DB queries; keep profile cache coherent (invalidate on update).
- Run testing agent again after fixes.

---

### Phase 4 — Post-MVP polish (only if time remains)
User stories:
1. As a user, I can upload an avatar image and see it update everywhere.
2. As a brand, I can filter/sort matches by genre, score, and availability.
3. As an artist, I can see status updates (Pending/Reviewing/Matched) change after actions.
4. As a developer, I can switch Resend from sandbox routing to real delivery by verifying a domain and changing one env var.
5. As a user, I get clearer inline error text for common failures (rate limit, credits, invalid token).

Tasks:
- UI polish for responsive breakpoints and drawer widths.
- Ensure all emails:
  - keep sandbox routing until domain verified
  - avoid implying arbitrary-recipient delivery is working.
- Add idempotency keys and tighter resend limits (backend already uses an idempotency key pattern; refine if needed).

## 3) Next Actions
1. ✅ Next.js App Router conversion + all pages/drawers/modals built and verified by screenshots (brand + artist + vault).
2. ✅ Scripted live E2E (real Supabase/OpenRouter/Resend): signup → setup → brief → Fit Scores → offer email accepted by Resend (sandbox inbox) → vault accept → campaign in_progress → UGC script.
3. ✅ Testing agent full pass (iteration_1) + fixes: campaign Edit auto-submit, setup genre prefill, forgot testid, popover placement, mobile rows/search, accepted-artist avatar. Verified: AI fallback chain + all-fail, vault decline, reset with valid token.
4. ✅ Delivery: README + backend/.env.example + frontend/.env.example; GitHub push command in final summary.

## 4) Success Criteria
- UI matches the reference panels closely (layout, spacing, casing, colors, pills, Fit Score badge, sidebar behavior).
- Server-side role routing works: Artist cannot access Analytics or brief creation by URL/API; Brand sees full nav.
- Core flow works end-to-end:
  - Brand creates brief → matches computed with Fit Scores → offer creates partnership code → email send accepted → vault token works → artist accepts/declines → campaign updates → UGC generation/approval.
- LLM failures never crash the app: inline muted-red error + retry.
- Resend email sending is reliable **to `EMAIL_SANDBOX_INBOX` only** in current no-domain state; do not claim broad deliverability.
