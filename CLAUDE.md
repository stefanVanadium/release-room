# Release Room: technical notes

pnpm monorepo (Node 22+, pnpm 9). Contract and scope: PLAN.md in the private repo (§2).

## Structure
- `shared/`: `types.ts` (data model + API response types), `calc.ts` (payout, lift, effectiveCpm; tested). Imported as `@rr/shared/types` and `@rr/shared/calc`.
- `backend/`: Fastify 5 + zod + Drizzle + better-sqlite3 on :3001. `src/app.ts` routes (prefix `/api`), `src/db/schema.ts` schema, `src/seed.ts` deterministic seed (fixed RNG, fixed dates), `src/mock.ts` url-hash stats. DB: `backend/data/app.db` (gitignored, auto-seeded if missing).
- `frontend/`: Vite + React 18 + Tailwind 3 + react-router 7 + TanStack Query on :5173 (proxy `/api` to :3001). `src/api.ts` has one hook per route, `src/components/` the shared UI, `src/pages/<name>/index.tsx` one folder per page.
- `./dev setup | start | reset`.

## Rules
- One person = one folder in `frontend/src/pages/`. Do not edit another person's folder.
- `shared/`, root `package.json`, backend schema and seed change only through the lead.
- Fetch only through `frontend/src/api.ts`. No `fetch` in pages or components.
- Use the components in `frontend/src/components/`; do not duplicate them. Every data zone needs loading, empty and error states.
- Payout is written only on review approve (`Submission.payout`); `estimatedPayout` is the pre-review estimate.
- Before a PR: `pnpm -r typecheck && pnpm -r build && pnpm -r test`.
