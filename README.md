# Release Room

Built for **Hackstage 2026** — **Tools for Artists & Talents** (Vanadium Systems).
Release Room is a single-release cockpit for artists and labels: pick the strongest audio hook, launch a clipping bounty on that sound, review creator submissions, and track views and streaming lift from one place — assisted by an AI Copilot that acts on live data behind explicit confirmation.

## Quick start

Requires **Node 22+** and **pnpm 9**.

```bash
./dev setup
./dev start
```

- **Dashboard:** http://localhost:5173
- **API:** http://localhost:3001/api (e.g. `GET /api/release`)
- **Mobile clipper page (LAN):** `http://<your-ip>:5173/c/<token>` (tokens are in `GET /api/bounties/bounty-1` → `submissions[].clipper.token`)

### AI Copilot (optional)

Copy `backend/.env.example` to `backend/.env` and set `ANTHROPIC_API_KEY` (or an Anthropic-compatible `ANTHROPIC_BASE_URL` + `AI_MODEL`). Without a key, the rest of the app runs normally on local data.

### Useful commands

- `./dev reset` — deletes the local SQLite database (`backend/data/app.db`); it is re-seeded automatically on the next `./dev start`.
- `./dev check` — runs the demo smoke check against the backend.
- `./dev hooks <file.mp3> [--release-id ID]` — runs local `librosa` audio analysis (`worker/hooks.py`) to detect candidate hook windows.

## What is real vs. mock

| Area | Status | Notes |
|---|---|---|
| Backend API & persistence | **Real** | Express + SQLite (`backend/data/app.db`), full CRUD for releases, hooks, bounties, and submissions. |
| Dashboard & clipper flow | **Real** | React/Vite UI (Overview, Hook Studio, Bounties, Campaign Report, Timeline, Sound Radar, `/c/<token>`). |
| AI Copilot | **Real** | Tool-calling against the live SQLite DB with a mandatory `ConfirmCard` before any write action. |
| Audio hook analysis | **Real** | Local Python `librosa` worker (`worker/hooks.py`) extracts candidate hook windows from audio files. |
| Views, bot scores & payouts | **Mock / Simulated** | Deterministic seed data for the demo release; TikTok/IG/YT views, bot-score flags, streaming lift, and payouts are simulated locally (no live social API keys or real payments required). |

## Production design: creator payouts & anti-fraud

In the hackathon demo, creator submissions and payouts are simulated locally. In production, the no-account `/c/:token` portal works without sacrificing identity or payment security:

- **Zero-friction entry, verified payout:** Submitting clips requires no password or signup. On the first approved payout, the creator receives a one-time **Stripe Connect Express** onboarding link (KYC + IBAN/card handled directly by Stripe; no banking data stored on our servers), with a ~7-day hold window for view stability and bot checks.
- **Account & clip ownership:** Creators prove ownership of their TikTok/Instagram handle once (TikTok/IG OAuth or a short verification code placed in bio). Only clips posted by the verified handle are eligible, and duplicate video IDs/hashes are rejected automatically.
- **Scoped, rotatable link tokens:** `/c/:token` is scoped per creator and can be rotated/revoked. A leaked link can at most submit clips — changing payout destination or withdrawing funds always requires verified identity confirmation.
