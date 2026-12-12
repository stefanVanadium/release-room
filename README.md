<div align="center">

# Release Room

**One cockpit for a single release: find the hook, pay creators to clip it, see what it did for streams.**

Hackstage 2026 · Tools for Artists & Talents · Vanadium Systems

[Slides](docs/slides.md) · [Quick start](#quick-start) · [Real vs. mock](#what-is-real-vs-mock)

<img src="docs/screenshots/overview.png" alt="Release Room overview: release stats, active bounty and timeline" width="900">

</div>

## The idea

A song breaks on TikTok when hundreds of creators use the right 15 seconds. Today artists guess which part, pay creators by DM and never learn what the money did. Release Room does it in one flow:

1. **Hook Studio** analyses the track and ranks candidate hooks; you pick one.
2. **Bounties** turn that hook into a paid clipping campaign (rate per 1k views, caps per platform, budget).
3. **Creators** join from a private link, no account, and submit clips.
4. **Review** clips with views and bot scores, approve or reject, and the budget updates live.
5. **Report** shows views, CPM and streaming lift per campaign.

An **AI Copilot** runs the same actions from chat ("approve every clip over 10k views") and always asks for confirmation before it writes anything.

## Screens

| Hook Studio | Bounty review | Creator portal |
|---|---|---|
| <img src="docs/screenshots/hooks.png" alt="Hook Studio" width="300"> | <img src="docs/screenshots/bounty-detail.png" alt="Bounty review table" width="300"> | <img src="docs/screenshots/clipper.png" alt="Creator portal" width="300"> |
| **New bounty** | **Campaign report** | **Sound radar** |
| <img src="docs/screenshots/bounty-new.png" alt="Bounty wizard" width="300"> | <img src="docs/screenshots/bounty-report.png" alt="Campaign report" width="300"> | <img src="docs/screenshots/radar.png" alt="Sound radar" width="300"> |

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

## Creators: no-account portal, payouts and anti-fraud

Each creator gets a private link (`/c/<token>`). Submitting a clip needs no account or password, so a creator can join straight from a TikTok or Discord message. In the demo, payouts are only recorded; the flow below is how real money would move.

- **Payouts.** "No account" means no password, not no identity. At the first approved payout the creator completes Stripe Connect Express onboarding (KYC + bank account) from the same link. Money goes only to that verified account, after a hold of about 7 days so bot scores and view counts can settle.
- **Account and clip theft.** The creator proves the TikTok/Instagram/YouTube handle once (a short code in the bio, or platform OAuth). Only clips posted by the verified handle are paid. A video ID or hash already submitted by someone else is rejected automatically.
- **Leaked link.** The token is unique per creator and can be rotated. The payout destination cannot change without email confirmation, so whoever holds the link can at most submit clips, never withdraw money.

## What is real vs. mock

| Area | Status | Notes |
|---|---|---|
| Backend API & persistence | **Real** | Express + SQLite (`backend/data/app.db`), full CRUD for releases, hooks, bounties, and submissions. |
| Dashboard & clipper flow | **Real** | React/Vite UI (Overview, Hook Studio, Bounties, Campaign Report, Timeline, Sound Radar, `/c/<token>`). |
| AI Copilot | **Real** | Tool-calling against the live SQLite DB with a mandatory `ConfirmCard` before any write action. |
| Audio hook analysis | **Real** | Local Python `librosa` worker (`worker/hooks.py`) extracts candidate hook windows from audio files. |
| Views, bot scores & payouts | **Mock / Simulated** | Deterministic seed data for the demo release; TikTok/IG/YT views, bot-score flags, streaming lift, and payouts are simulated locally (no live social API keys or real payments required). |
