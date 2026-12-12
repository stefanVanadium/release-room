# Architecture

```mermaid
flowchart LR
  Browser[React / Vite browser] -->|JSON and SSE via /api| API[Fastify]
  API --> Services[Services]
  Services --> DB[(SQLite via Drizzle)]
  API --> Assets[Audio and rendered assets]
  API -->|upload| Worker[Python hooks.py / librosa]
  API -->|clip rendering| FFmpeg[FFmpeg]
  API --> Chat[AI chat]
  Chat -->|configured| Anthropic[Hosted Anthropic]
  Chat -->|fallback or forced| Replay[Deterministic replay]
  Chat --> Catalog[Shared AI tool catalog]
  Catalog --> Services
  Host[MCP client] -->|stdio| MCP[MCP server]
  MCP --> Catalog
  MCP -->|in-process requests| API
```

Fastify runs the shared AI catalog against the service layer. The separate MCP process uses the same catalog and SQLite database. Its route-backed tools use Fastify injection without opening an HTTP listener. Chat conversations and pending confirmations live in memory. The app uses Anthropic when configured and defaults to deterministic replay without a key. `DEMO_REPLAY=1` forces replay. [App](../backend/src/app.ts), [chat](../backend/src/ai/chat.ts), [MCP](../backend/src/mcp.ts).

## Real and simulated behavior

SQLite persists releases, campaigns, creator submissions, reviews, messages and feedback. Uploads run the librosa worker, and FFmpeg renders starter clips. SQLite tracks the records for audio and rendered files stored on disk. Bundled audio and covers live in `frontend/public/storage`.

The local seed supplies the demo artists, content, streaming history and Radar snapshots. `mockStats` derives clip views, likes and bot scores from submitted URLs. Reports use these simulated inputs and actual review events. The UI also uses sample sounds and statistics when a bounty has no stored sound data. Payouts are recorded locally without transferring money. [Seed](../backend/src/seed.ts), [services](../backend/src/services.ts), [uploads](../backend/src/releases.ts), [clips](../backend/src/clips/index.ts), [worker](../worker/hooks.py), [sound fallback](../frontend/src/pages/bounties/sounds.ts), [README](../README.md#what-is-real-vs-mock).

## HTTP API

Public routes include anonymous dashboard writes. The app has no artist authentication middleware. Clipper routes use the bearer token in the URL. Each IP can make up to 120 portal requests, 30 AI requests and five upload requests per minute. AI tool writes require confirmation. [App](../backend/src/app.ts), [chat](../backend/src/ai/chat.ts), [services](../backend/src/services.ts).

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/api/release` | Public | Current release and hooks |
| GET | `/api/hooks` | Public | Current release and hooks |
| POST | `/api/hooks/:id/choose` | Public | Choose hook |
| GET | `/api/releases` | Public | List or get releases |
| GET | `/api/releases/:id` | Public | List or get releases |
| GET | `/api/releases/:id/hooks` | Public | Release data and audio |
| GET | `/api/releases/:id/bounties` | Public | Release data and audio |
| GET | `/api/releases/:id/timeline` | Public | Release data and audio |
| GET | `/api/releases/:id/audio` | Public | Release data and audio |
| POST | `/api/releases` | Public | Upload and analyze audio |
| POST | `/api/hooks/:hookId/clips` | Public | Render clips |
| GET | `/api/clips/:id` | Public | Fetch rendered clip |
| GET | `/api/bounties` | Public | List or create bounties |
| POST | `/api/bounties` | Public | List or create bounties |
| GET | `/api/bounties/:id` | Public | Bounty and report |
| GET | `/api/bounties/:id/report` | Public | Bounty and report |
| GET | `/api/bounties/:id/messages` | Public | Read or post messages |
| POST | `/api/bounties/:id/messages` | Public | Read or post messages |
| PUT | `/api/bounties/:id/clip-of-week` | Public | Select clip |
| POST | `/api/submissions/:id/review` | Public | Review or comment |
| POST | `/api/submissions/:id/comments` | Public | Review or comment |
| GET | `/api/timeline` | Public | Timeline and radar |
| GET | `/api/radar` | Public | Radar |
| GET | `/api/radar/city-insights` | Public | Simulated city momentum and recommendations |
| POST | `/api/timeline/:id/toggle` | Public | Toggle task |
| POST | `/api/ai/chat` | Public | Stream chat and confirm tool calls |
| POST | `/api/ai/confirm` | Public | Stream chat and confirm tool calls |
| GET | `/api/c/:token` | Clipper token | Portal and submissions |
| GET | `/api/c/:token/submissions` | Clipper token | Portal and submissions |
| POST | `/api/c/:token/submissions` | Clipper token | Submit clip |
| GET | `/api/c/:token/bounties/:bountyId/messages` | Clipper token | Read or post messages |
| POST | `/api/c/:token/bounties/:bountyId/messages` | Clipper token | Read or post messages |
| GET | `/api/c/:token/bounties/:bountyId/community` | Clipper token | Community |

`POST /api/releases` takes strict query parameters `title` and `artist` (1–200 characters each) and `releaseDate` (ISO date), plus a raw WAV or MP3 body up to 25 MiB. Use `audio/wav`, `audio/mpeg`, or `application/octet-stream`; the file is validated and a declared audio type must match. Only one analysis runs at a time, with a 180-second worker timeout. [Routes](../backend/src/releases.ts), [validation](../backend/src/audio-upload.ts).

Production clipper tokens are 43-character base64url values, expire after 30 days, and can be issued or revoked locally with `pnpm --filter @rr/backend exec tsx src/scripts/clipper-token.ts issue|revoke CLIPPER_ID`. Only non-production demo responses expose weak demo tokens; production rejects them. Treat the portal link as a secret. [Token CLI](../backend/src/scripts/clipper-token.ts), [validation](../backend/src/services.ts).
