<div align="center">

# 🎵 Hackstage Challenge 03
### AI-Powered B2B Brand-to-Artist Matchmaking & Campaign Broker

[![Hackstage 2026](https://img.shields.io/badge/Hackstage_2026-Challenge_03-8A2BE2?style=for-the-badge)](https://hackstage.ro)
[![Jackpot Bridge](https://img.shields.io/badge/Jackpot_Track-Automated_UGC-FF1493?style=for-the-badge)](#core-mvp-features)
[![Build Window](https://img.shields.io/badge/Build-24h_Fresh_Start-00C853?style=for-the-badge)](#24-hour-hackathon-execution-plan)
[![Stack](https://img.shields.io/badge/Stack-Next.js_%7C_FastAPI_%7C_OpenRouter-111827?style=for-the-badge)](#tech-stack--architecture)

*Turning multi-week agency spreadsheet & WhatsApp negotiations into a 60-second AI-matched, Spark-ready brand sponsorship workflow.*

[Core Features](#-core-mvp-features) • [Architecture](#-tech-stack--architecture) • [24h Build Plan](#-24-hour-hackathon-execution-plan) • [Demo Flow](#-3-minute-live-stage-demo-flow) • [Quickstart](#-local-setup--running)

</div>

---

## 🎯 The Problem & Positioning

Entertainment groups and talent rosters—such as **Global Records**, **The Drop**, **WBT (We Believe in Talents)**, **Selly Media Network**, **Beach, Please! / Nibiru**, and **Vidra Productions**—manage hundreds of artists, creators, festival activations, and commercial film properties[cite: 3, 10, 20]. Today, matching a brand brief to the right talent, verifying cross-platform audience overlap, negotiating deliverables, and collecting paid-ad codes happens manually across spreadsheets and WhatsApp groups[cite: 6, 10].

**This MVP is an automated B2B brokerage layer** sitting directly between **Brand Budgets** and **Label/Agency Talent Rosters**—built for **Challenge 03 (Brand Partnerships)** with a native bridge to the **Jackpot Track (Automated UGC for Artists)**[cite: 3, 20].

---

## ✨ Core MVP Features

| Module | What It Does | Why It Matters |
| :--- | :--- | :--- |
| **🪪 Unified Audience Persona Card** | Ingests public profile signals (Spotify Artist & TikTok/IG handles, monthly listeners, top cities, engagement rates, music genre embeddings, brand safety)[cite: 3]. | Replaces vanity follower counts with verified audience-to-brand affinity[cite: 3, 11]. |
| **🧠 Semantic Brief Matcher & Bundle Builder** | Takes a campaign brief (product, target audience, budget), scores and ranks talent or multi-tier packages (e.g., *1 headliner + 5 WBT creators + 1 festival/resort activation*), explains overlap, and drafts outreach emails[cite: 3, 20]. | Cuts agency campaign packaging from ~14 days down to seconds[cite: 11, 21]. |
| **🎬 Automated UGC Script & Storyboard Generator** *(Jackpot Bridge)* | Generates **3 ready-to-shoot TikTok/Reels UGC scripts + visual storyboards** blending the artist's latest track with the brand's product upon match[cite: 3, 20]. | Bridges Challenge 03 with automated artist/song content creation[cite: 3, 20]. |
| **🔐 1-Click Spark / Partnership Code Vault** | Talent/manager portal to accept the deal card, submit the video link + **TikTok Spark Ad / Meta Partnership code**, and unlock payout/UTM tracking—triggered via live email[cite: 3, 4]. | Enables instant paid amplification without risky social account auto-posting[cite: 3, 11]. |

---

## 🛠️ Tech Stack & Architecture

```mermaid
flowchart LR
    A[Brand Portal<br/>Next.js / Tailwind] -->|Campaign Brief| B[Backend API<br/>FastAPI / Express]
    B --> C[(SQLite / Supabase<br/>Seeded RO Roster)]
    B --> D{OpenRouter / Kilo<br/>Fallback Router}
    D -->|Fast Scoring & JSON| E[DeepSeek V4.1 Flash / Mistral]
    D -->|Creative & Pitches| F[Claude]
    B -->|Live Offer Email| G[Resend / Nodemailer]
    G -->|1-Click Deal Link| H[Talent / Label Portal<br/>Spark Code Vault]
