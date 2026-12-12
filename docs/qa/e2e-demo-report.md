# E2E Demo Verification Report (`pitch/demo.md`)

- **Branch:** `test/e2e-demo-gemini-laur`
- **Script:** [`e2e/demo.spec.mjs`](file:///home/stefanlv/hackathon/release_room_public/e2e/demo.spec.mjs)
- **Environment:** `DEMO_REPLAY=1 ./dev start` after `./dev reset` (Chromium headless `1440×900` dark; `390×844` dark for E4)
- **Console errors:** `0`
- **Page errors (`pageerror`):** `0`
- **HTTP `>= 400` responses:** `0`

## Rezumat pași (E1–E6 + Închidere)

| Pas | Ecran / Flux | Status | Rezultat observat |
|---|---|---|---|
| **E1** | Overview (`/`) + Copilot | **PASS** | *Neon Hearts* și *Mara Vane* afișate, 4 KPI-uri randate (`Approved views`, `Streaming lift`, `Budget paid`, `Effective CPM`), Copilot deschis cu `Ctrl+J` și a răspuns la `Ce am de făcut azi pentru lansare?` invocând `get_release` (`Release & KPIs`) și `list_timeline` (`Release timeline`). |
| **E2** | Hook Studio (`/hooks`) | **PASS** | Navigare pe `/hooks`, click **Play** pe primul hook a activat player-ul, Copilot a recomandat `hook-1` (`list_hooks`), `Alege-l` a afișat `ConfirmCard` și confirmarea a executat `choose_hook` (`Approved`). |
| **E3** | Lansare Bounty (Copilot) | **PASS** | `Lansează un bounty de 500 € pe TikTok și Reels` a afișat `ConfirmCard`; confirmarea a rulat `create_bounty` + `navigate` către `/bounties/bounty-01bdcd78` (*Neon Hearts clip challenge*). |
| **E4** | Pagina clipperului (`/c/<token>`, `390×844`) | **FAIL** | Formularul pe `/c/clip886b7534` a acceptat linkul TikTok valid (`Sent. Estimated earning: $2.78 — paid after review.`) și a respins `https://vimeo.com/12345` (`Only TikTok, Instagram or YouTube links work here.`), dar fluxul din `pitch/demo.md` a eșuat pe 2 puncte (vezi bug-urile #1 și #2). |
| **E5** | Review clipuri (`/bounties/<id>`) | **FAIL** | Bounty-ul nou `/bounties/bounty-01bdcd78` nu are clipuri trimise din cauza bug-ului #2. Pe fallback `/bounties/bounty-1`, **Approve** a funcționat și a crescut `Budget spent` de la `$1,291.13` la `$1,436.71` (of `$3,000`), însă bannerul de Undo a afișat statusul vechi (vezi bug-ul #3). |
| **E6** | Raport (`/bounties/<id>/report`) | **PASS** | KPI-urile și cele 2 grafice Recharts (`svg.recharts-surface`) s-au randat pe `/bounties/bounty-1/report`; `/bounties/bounty-01bdcd78/report` s-a încărcat fără erori. Notă: ruta `/report` nu este definită (randă fallback-ul *Page not found*). |
| **Închidere** | Overview (`/`) | **PASS** | Click pe **Overview** din sidebar a revenit curat pe `/`. |

## Bug-uri găsite

1. **Lipsește linkul de clipper (`/c/<token>`) de pe pagina bounty-ului**
   - **Locație:** [`frontend/src/pages/bounties/detail.tsx`](file:///home/stefanlv/hackathon/release_room_public/frontend/src/pages/bounties/detail.tsx#L146-L175)
   - **Detalii:** `pitch/demo.md` (E4) cere copierea linkului de clipper (`/c/<token>`) direct de pe `/bounties/<id>`, dar `BountyDetailPage` nu afișează niciun link sau token de clipper în UI.

2. **Pagina clipperului (`/c/<token>`) trimite clipurile în `bounty-1` în loc de bounty-ul creat în E3**
   - **Locație:** [`frontend/src/pages/clipper/index.tsx`](file:///home/stefanlv/hackathon/release_room_public/frontend/src/pages/clipper/index.tsx#L230) și [`backend/src/services.ts`](file:///home/stefanlv/hackathon/release_room_public/backend/src/services.ts#L126-L129)
   - **Detalii:** `getClipperHome` returnează toate bounty-urile active în ordinea inserării în DB (`bounty-1` și `bounty-3` există din seed înaintea bounty-ului nou), iar `ClipperPage` selectează `home.data?.bounties[0]`. Ca urmare, `/c/clip886b7534` se leagă de `bounty-1` (*Neon Hearts: chorus challenge*) în loc de bounty-ul nou creat în E3 (`bounty-01bdcd78`), lăsând `/bounties/bounty-01bdcd78` cu 0 clipuri la pasul E5.

3. **Bannerul Undo din `BountyDetailPage` afișează statusul anterior după Approve/Reject**
   - **Locație:** [`frontend/src/pages/bounties/detail.tsx`](file:///home/stefanlv/hackathon/release_room_public/frontend/src/pages/bounties/detail.tsx#L49-L52) și [`frontend/src/pages/bounties/detail.tsx`](file:///home/stefanlv/hackathon/release_room_public/frontend/src/pages/bounties/detail.tsx#L200-L204)
   - **Detalii:** `setStatus` salvează `submission: s` (cu `s.status === 'submitted'`), iar bannerul folosește `undo.submission.status` în `detail.changed`, afișând `@sora.cuts set to Submitted. Undo` imediat după click pe **Approve** în loc de `Approved`.

## Observații non-blocante

- **E1 KPI labels:** [`frontend/src/pages/overview/index.tsx`](file:///home/stefanlv/hackathon/release_room_public/frontend/src/pages/overview/index.tsx#L108-L156) afișează `Approved views`, `Streaming lift`, `Budget paid`, `Effective CPM` (față de formularea din `pitch/demo.md`: hook ales, bounty activ, views totale, lift streaming).
- **Ruta `/report`:** [`frontend/src/App.tsx`](file:///home/stefanlv/hackathon/release_room_public/frontend/src/App.tsx#L35-L41) definește doar `bounties/:id/report`; navigarea directă pe `/report` afișează pagina 404 (`EmptyState`).
