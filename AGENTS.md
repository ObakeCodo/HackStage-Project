# AGENTS.md — Hackstage Challenge 03 (HS project)

This file gives instructions to any AI coding or planning agent working in this folder. The full project brief is in `CLAUDE.md`. The skills list is in `skill.md`. Read both before starting work.

## What we are building
An AI-powered B2B brand-to-artist matchmaking and campaign broker for Hackstage Challenge 03 (Brand Partnerships), with a light bridge to the Jackpot UGC track. We are a middleman between brand budgets and talent rosters. We do not host music, build a consumer feed, or auto-post to social accounts.

Core MVP:
1. Audience Persona Card built from public artist stats only.
2. Semantic Brief Matcher and Bundle Builder with a Fit Score and outreach email drafts.
3. UGC Script and Storyboard Generator.
4. 1-Click Spark / Partnership Code Vault and a live "Send Offer" email.

## Rules every agent must follow
- **Fresh-start rule:** do not write production application code in this folder before the Hackstage build window (12–13 Dec 2026, Bucharest). Before then, only planning docs, pitch material, cleaned JSON datasets of public stats, and tested LLM prompts are allowed.
- **No fake AI output:** LLM results must come from real inference, not hardcoded mockups.
- **No private data:** never scrape private listening or watch histories, and never use platform APIs in ways that break their terms.
- **Platform terms:** do not build an agent that auto-posts to social accounts.
- **Stay in scope:** items in the "Future features" section of `CLAUDE.md` are not part of the 24h build.

## Working in this folder
- Keep planning and reference files here. Keep application code in a separate repo.
- Load the skills listed in `skill.md` before starting a task.
- Flag unverified claims instead of stating them as fact. The source reports and jury bios need checking before use.
- Use one consistent brokerage fee figure in any pitch or doc. The sources currently disagree (10–15% vs 12%).

## Stack (summary)
- UI: React + Tailwind, dark mode, built with Google AI Studio or Antigravity.
- Backend: FastAPI or Express, with Supabase for the database.
- LLM routing: OpenRouter or Kilo Gateway, with fallback DeepSeek → Mistral → Claude.
- Email: Resend or Nodemailer.
- Tunnel for jury testing: cloudflared or ngrok.

## Team
Edmond (lead) and Eric (teammate).
