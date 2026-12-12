# Release Room

Dashboard for a label's marketing person: a track comes in, you pick the hook, launch a clipping bounty on that sound, and see the clips, views and the streaming lift. One release, end to end, on mock data with simulated payouts.

Built for Hackstage (Dec 2026).

## Run it

Needs Node 22+ and pnpm 9.

```bash
./dev setup && ./dev start
```

- Dashboard: http://localhost:5173
- API: http://localhost:3001/api (try `/api/release`)
- Clipper page (open on a phone on the same network): `http://<your-ip>:5173/c/<token>`. Tokens are in `GET /api/bounties/bounty-1` (`submissions[].clipper.token`).

`./dev reset` deletes the local database; it is re-created with the same seed data on the next start.

## Screens

Overview, Hook Studio, Bounties (wizard, detail, review), Campaign report, Timeline, Sound Radar, and the mobile clipper page.
