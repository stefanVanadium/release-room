# Security Policy

Release Room is a hackathon prototype built for Hackstage (Dec 2026). This document summarizes the security controls currently implemented on `main` and the known limitations that must be addressed before production deployment.

## Implemented Controls

- **Strict input & upload validation** (PR #90):
  - All API payloads are validated with Zod schemas; invalid requests fail fast with `400`.
  - Audio uploads (`/api/releases/:id/audio`) enforce a 25 MB size cap and verify file magic bytes (WAV/MP3) rather than trusting MIME headers or extensions.
  - Clipper submission links are restricted to allowed social domains (`tiktok.com`, `instagram.com`, `youtube.com`).
- **Public route hardening & headers** (PR #115):
  - Clipper portal routes (`/c/:token`) use unguessable random tokens and expose only public bounty metadata.
  - Rate limiting is enforced before body parsing on public portal, AI chat, and upload endpoints.
  - Standard security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, CSP) are returned on API responses.
- **Human-in-the-loop AI Copilot**:
  - Copilot tools that mutate database state (launching bounties, approving clips, posting bounty messages) require an explicit `ConfirmCard` confirmation from the user before execution.
- **Dependencies & secrets** (PR #125):
  - `pnpm audit` is clean (Vitest updated to `4.1.12`).
  - No API keys or `.env` files are tracked in git (only `backend/.env.example`); git history was scanned for Anthropic, OpenAI, GitHub, and Google API key patterns with zero matches.

## Known Limitations (Hackathon Scope)

1. **No label authentication / RBAC**: The label dashboard (`/`, `/tracks`, `/hooks`, `/bounties`, `/settings`) assumes a trusted local or single-team demo session. Production requires OAuth/SSO, session cookies (`HttpOnly`, `Secure`, `SameSite`), and per-label tenant isolation.
2. **In-memory rate limiting**: Current rate limits reset on server restart and do not share state across instances. Production should back rate limiting with Redis or an API gateway.
3. **Local SQLite storage**: Data is stored in a local SQLite file (`backend/data/`) without encryption at rest. Production should migrate to managed Postgres with encrypted backups.
4. **Simulated payouts & social metrics**: Views, bot-score signals, and payouts are deterministic mocks for the demo. Production requires verified TikTok/Instagram/YouTube API integrations and Stripe Connect Express (with KYC and hold periods).
5. **Local audio worker**: `librosa` analysis runs in a local Python process. Production should isolate media processing in sandboxed worker containers with strict CPU/memory/timeout limits.

## Reporting a Vulnerability

If you discover a security issue in this repository, please open a private security advisory on GitHub or contact the maintainers directly rather than posting exploit details in a public issue.
