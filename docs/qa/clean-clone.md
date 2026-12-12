# Clean public clone smoke test

Verified on 13 December 2026 from a fresh clone of `stefanVanadium/release-room` at `e6be0e7`, using Node `v22.24.0` and pnpm `9.12.0`. No `backend/.env`, API key, or demo replay was used.

The README's Quick start worked as written. `./dev setup` exited 0 after installing the locked workspace dependencies. `./dev start` reported:

```text
Backend  http://localhost:3001  (DB seeded automatically if missing)
Frontend http://localhost:5173  (also on your LAN IP, e.g. for the phone page /c/<token>)
```

The dashboard returned HTTP 200. `GET /api/release` returned the seeded `release-1` (Neon Hearts). Playwright rendered the dashboard at 1440 px and opened the seeded creator portal at 390 px.

`./dev check` exited 0:

```text
OK release and hooks: loaded seeded release and available hook
OK choose hook: chosen hook persisted
OK find clipper: found seeded active bounty and clipper
OK create bounty: created active bounty for selected hook
OK submit clip: clip is pending with estimated payout
OK approve and report: approval, report and release identity verified
```

The optional upload setup also worked with Python `3.14.4`, `librosa` `1.0.1`, and FFmpeg `8.0.1`. After installing `worker/requirements.txt` in the README's `.venv`, `AUDIO_PYTHON="$PWD/.venv/bin/python" pnpm --filter @rr/backend exec vitest run src/releases.test.ts` exited 0:

```text
Test Files  1 passed (1)
     Tests  1 passed (1)
```
