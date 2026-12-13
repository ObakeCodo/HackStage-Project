# CLAUDE.md — Hackstage Challenge 03 (HS project)

## Project
Team entry for Hackstage (Global Records Group entertainment hackathon, Bucharest, in-person build 12–13 Dec 2026). We are on **Challenge 03: Brand Partnerships**, with a light bridge to the **Jackpot** track (automated UGC content for artists).

**Product:** an AI-powered B2B brand-to-artist matchmaking and campaign broker. It is a middleman layer between brand budgets and label/agency talent rosters. We do not host music, build a consumer feed, or auto-post to social accounts.

**Working name:** none yet.

## Core MVP (in scope)
1. **Audience Persona Card**: a unified audience view for each artist built from public stats (Spotify monthly listeners, top cities, engagement rates, genre embeddings, brand-safety flags). No private listening-history scraping.
2. **Semantic Brief Matcher and Bundle Builder**: a brand enters product, target audience and budget. The AI ranks the top 5 artists or creators with a Fit Score, explains the overlap, can build a bundle (e.g. 1 headliner + 5 WBT creators + 1 festival/resort activation), and drafts outreach emails.
3. **UGC Script and Storyboard Generator** (Jackpot bridge): 3 TikTok/Reels scripts and storyboards that blend the artist's song with the brand product.
4. **1-Click Spark / Partnership Code Vault + live email trigger**: the artist accepts a deal card and uploads a video link plus TikTok Spark Ad or Meta Partnership code. "Send Offer" sends a real email (Resend or Nodemailer) to a jury inbox during the demo.

**Out of scope (cut):** consumer social app; OAuth scraping of private watch/listening history; AI agent that auto-posts to platforms; content production or hosting.

## Required changes to the existing MVP (from team notebook, 12 Dec 2026)
Apply these to the current build now. Items marked "confirm" are unclear in the handwritten notes.

**Brand account: dashboard**
- Keep campaigns, but clicking the campaigns card opens a pop-up window with active campaigns and past campaigns.
- Remove the Artists section.
- Add a budget view: clicking it shows expenses and budget per month.
- Remove the Offers section.
- Add a creators leaderboard, with an upgrade prompt.
- Sales view: total revenue per campaign, costs, total creators, new customers per creator, quarter progress.
- Retention rate / "CERN" metric (confirm: possibly CPM).

**Brand account: sidebar, layout and design**
- Sidebar hides automatically and only shows when the cursor is over it.
- Lighter theme. The current layout is very large, has too much empty space, and feels generic and static. Tighten it.
- Remove the Account item from the sidebar.
- Campaigns: remove, or bring over the sales view and other items here (confirm which).

**Creator account: dashboard**
- Earnings.
- Campaigns card (combines active campaigns and offers received). Click opens a pop-up with tabs: Active, Past, Offers received, and offers analytics (offers received, accepted, declined, acceptance rate).
- Remove the AVG list score (confirm: "AVG lit").
- Posts analytics.

**Analytics (creator side, decided 13 Dec 2026)**
- Platform switcher at the top left of the page, to choose which connected platform is shown (TikTok, YouTube, Instagram, Spotify).
- Per-platform data comes from that platform's developer API, only for accounts the creator connects with consent.
- Campaign analytics (in their own window, not the main view): campaign name, brand, dates, status, payment, deliverables, views, likes, comments, shares, engagement rate, earnings. Campaign performance moves out of the main view.

**Matches (decided 13 Dec 2026)**
- Creator side: replace Matches with an **Opportunities** view. It lists brand briefs that fit the creator, with Fit Score, the reasons, and accept/decline. Offers stay in the Campaigns card.
- Brand side: Matches is core MVP #2 (Brief Matcher), so it is not removed. Colleague owns this; confirm before changing.

**Account**
- Add a link social button.

**Gaps: not built yet, needed**
- Selection criteria for creators.
- How creators are attached to a brand or campaign.
- Working login and sign-up.
- A structured AI prompt that scores creators against the criteria and decides which creators to shortlist from.
- AI API integration.

**Decisions (Edmond, 13 Dec 2026)**
- Account types for the 24h build: brands and creators only. "Creators" covers artists and content creators. Talent managers are deferred to a later version.
- Campaigns: resolved by the combined Campaigns card (creator side, above). Brand-side campaigns follow the brand dashboard note and are owned by the colleague.
- Platform status for the demo: TikTok is the first platform to connect. Spotify's developer access is restricted, so its stats are treated as unavailable unless approved. Instagram and YouTube are unverified. Any platform not connected in time shows clearly labelled sample data.
- Data policy change: creators can connect their own accounts through OAuth, with consent, to show analytics. This is not scraping. Listening and watch history stays out of scope.

## Demo (3 minutes, no slides)
- 0:00–0:30 hook: agencies match briefs by hand over spreadsheets and WhatsApp.
- 0:30–2:00 live: paste a brief (e.g. energy drink, 18–24 hip-hop/urban fans in Romania, €30k) → ranked artists with overlap reasoning → "Generate Campaign & UGC Concepts" → "Send Offer" → live email.
- 2:00–3:00 business model and scale.


## Stack
- UI: Google AI Studio / Antigravity, with Mobbin references (Stripe, Linear, Modash style). Dark-mode React + Tailwind.
- Scaffold (Hour 1 only): Emergent Labs or Devin for Next.js/React + FastAPI/Express + Supabase.
- Coding: Claude Code or OpenCode on localhost.
- LLM routing: OpenRouter or Kilo Gateway with fallback DeepSeek → Mistral → Claude, to avoid 429s during the live demo. Claude for pitch and UGC reasoning.
- DB: Supabase seeded with 15–20 fake Romanian artists, creators, brands.
- Live URL: cloudflared or ngrok (around Hour 20–21) so jury can test on phones.

## Rules and traps (must respect)
- **Fresh-start rule:** no pre-written production code. Only prepare: pitch narrative, Mobbin moodboards, cleaned JSON datasets of public stats, tested LLM prompts. All application code is written inside the 24h window.
- Application deadline was **7 Dec 2026, 23:59**. Confirm our team application was submitted before any code work.
- Do not fake LLM output with hardcoded mockups. The jury's technical lead (Mihai Ionică) will inspect this.
- Job-offer incentive exists ("best builders get a job offer"). Pitch as an internal AI revenue engine for Global Records Group / WBT.

## Jury (pitch to their pain)
- Ștefan Lucian & Alexandra Crăciunescu (Global Records): roster to ad-sales machine, no added headcount.
- Andrei Șelaru & Mihai Ionică (Selly / Beach, Please! / Nibiru): sponsor ROI, youth attention, scale.
- Alexandra Hash (Vidra Productions): also match brands to film productions.
- Bible Chat founders (Bălașa, Iordache, Stancu): unit economics, latency, working product. No fluff.
- Dan Oros (Google CEE, ex-Creatopy / The Brief): will spot fake AI wrappers. Show ad-creative adaptation and conversion tracking.
- Alex Cotoi, The Motans, Claudiu Ilioiu (WBT / Beach, Please! / Nibiru): artist brand-safety and image protection; Ilioiu's "Bundle Builder" pain.

## Q&A answers to have ready
- **Cold start:** partner with talent aggregators (Global Records, WBT, Selly Media Network) to import 100+ verified artists on Day 1.
- **GDPR / API bans:** aggregated public stats, voluntary artist media kits, and analytics from accounts a creator connects with their own consent (OAuth, revocable). Never private listening or watch histories.
- **Pricing:** SaaS + take-rate hybrid (see business model above).

## Future features (post-MVP, not for the 24h build)
- **Talent manager account type:** deferred. Brand and creator accounts are in the 24h build. Each account type gets its own onboarding and portal.
- **Data analytics by account type:** the analytics shown depend on which of the three account types is logged in.
- **Automatic deal chat:** once an offer email is sent, a chat opens automatically, with a message from the company to the artist, so the two can discuss contract details if needed.
- **Official deal document templates:** templates for the documents needed to close this kind of deal. They are sent automatically, with the details filled in, once both sides agree.
- **Unclear item:** the last message in the team chat was cut off mid-word ("A secur..."). Confirm with Edmond what it was before adding it here.

## Working rules for Claude in this folder
- **Load skills first:** before starting any task in this project, read `skill.md` in this folder and load the skills it lists (caveman, impeccable, and the built-in ones) using the Skill tool, before doing any work.
- Keep this folder for planning docs, datasets, prompts and pitch material. Build app code only during the event window, in a separate repo.
- Be direct about risks, especially rule violations and unverified claims. Flag unsupported facts from the source reports.
- Source baseline: Strategy & Pitch Report and MVP Build Compilation (both dated 6 Dec 2026). Jury bios came from web sources cited in the report and should be re-checked before use.
- Team: Edmond (lead) and Eric (teammate).
