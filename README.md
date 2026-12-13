<div align="center">

# Release Room

[![CI](https://github.com/stefanVanadium/release-room/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/stefanVanadium/release-room/actions/workflows/ci.yml?query=branch%3Amain)

**One cockpit for a single release: find the hook, pay creators to clip it, see what it did for streams.**

Hackstage 2026 · Tools for Artists & Talents · Vanadium Systems

[Slides](docs/slides.md) · [Architecture](docs/architecture.md) · [Quick start](#quick-start) · [Real vs. mock](#what-is-real-vs-mock)

<img src="docs/screenshots/overview.png" alt="Release Room overview: release stats, active bounty and timeline" width="900">

</div>

## The idea

A song breaks on TikTok when hundreds of creators use the right 15 seconds. Today artists guess which part, pay creators by DM and never learn what the money did. Release Room does it in one flow:

1. **Tracks & Hook Studio** let you switch between releases or upload a new WAV/MP3 (≤ 25 MB), analyse the track and rank candidate hooks; you pick one.
2. **Bounties** turn that hook into a paid clipping campaign (rate per 1k views, caps per platform, budget, optional brand/sponsor co-funding and 2–3 sounds).
3. **Creators** join from a private link, no account, submit clips, read bounty messages, get clip feedback/reactions and see the leaderboard & **Clip of the week**.
4. **Review** clips with views and bot scores, approve or reject, and the budget updates live.
5. **Report & Sound Radar** show views, CPM, streaming lift with a per-sound (`bySound`) and sponsor breakdown, plus **Where it's hot** momentum cities that prefill a new bounty.

An **AI Copilot** runs the same actions from chat ("approve every clip over 10k views", drafting briefs, posting bounty messages) and always asks for confirmation before it writes anything.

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

### Track uploads and hook analysis

Install the Python dependencies for uploads. Start the server with the virtual environment activated, or set `AUDIO_PYTHON` to its Python executable.

```bash
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r worker/requirements.txt
./dev start
```

Set `AUDIO_PYTHON` when running the upload integration test so it invokes the same worker as the server. Clip rendering also requires FFmpeg with H.264 and drawtext.

### Useful commands

- `./dev reset` — deletes the local SQLite database (`backend/data/app.db`); it is re-seeded automatically on the next `./dev start`.
- `DEMO_REPLAY=1 ./dev start` — starts the app with deterministic offline AI Copilot replay (no API key or internet required for demos/E2E).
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
| Backend API & persistence | **Real** | Fastify + SQLite (`backend/data/app.db`), strict Zod validation + magic-bytes/25 MB check on audio upload; full CRUD for releases, hooks, bounties + sponsor, submissions, messages/comments/community. |
| Dashboard & clipper flow | **Real** | React/Vite UI (Overview, Tracks, Hook Studio, Bounties + sponsor + 2–3 sounds, Campaign Report with `bySound` & sponsor, Timeline, Sound Radar with "Where it's hot", `/c/<token>` with messages, feedback & leaderboard; cross-OS Mac/Win/Linux). |
| AI Copilot | **Real** | Tool-calling against the live SQLite DB with a mandatory `ConfirmCard` before any write action (including `draft_brief` and `post_bounty_message`). |
| Audio hook analysis | **Real** | Local Python `librosa` worker (`worker/hooks.py`) extracts candidate hook windows from audio files. |
| Views, bot scores & payouts | **Mock / Simulated** | Deterministic seed data for the demo release; `/tracks` upload and `/c/<token>` feed are wired to the live backend API; no live social API keys or real payments required. |
