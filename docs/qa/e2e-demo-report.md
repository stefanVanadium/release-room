# E2E Demo Verification Report (`pitch/demo.md`)

- **Branch:** `fix/e4-e5-demo-gemini-laur`
- **Script:** [`e2e/demo.spec.mjs`](file:///home/stefanlv/hackathon/release_room_public/e2e/demo.spec.mjs)
- **Environment:** `DEMO_REPLAY=1 ./dev start` after `./dev reset` (Chromium headless `1440×900` dark; `390×844` dark for E4)
- **Result:** **PASS 100%** (exit code `0`)
- **Console errors:** `0`
- **Page errors (`pageerror`):** `0`
- **HTTP `>= 400` responses:** `0`

## Rezumat pași (E1–E6 + Închidere)

| Pas | Ecran / Flux | Status | Rezultat observat |
|---|---|---|---|
| **E1** | Overview (`/`) + Copilot | **PASS** | *Neon Hearts* și *Mara Vane* afișate, 4 KPI-uri randate (`Approved views`, `Streaming lift`, `Budget paid`, `Effective CPM`), Copilot deschis cu `Ctrl+J` și a răspuns la `Ce am de făcut azi pentru lansare?` invocând `get_release` (`Release & KPIs`) și `list_timeline` (`Release timeline`). |
| **E2** | Hook Studio (`/hooks`) | **PASS** | Navigare pe `/hooks`, click **Play** pe primul hook a activat player-ul, Copilot a recomandat `hook-1` (`list_hooks`), `Alege-l` a afișat `ConfirmCard` și confirmarea a executat `choose_hook` (`Approved`). |
| **E3** | Lansare Bounty (Copilot) | **PASS** | `Lansează un bounty de 500 € pe TikTok și Reels` a afișat `ConfirmCard`; confirmarea a rulat `create_bounty` + `navigate` către `/bounties/bounty-446c6abc` (*Neon Hearts clip challenge*). |
| **E4** | Pagina clipperului (`/c/<token>`, `390×844`) | **PASS** | `BountyDetailPage` expune linkul `/c/clip886b7534?bounty=bounty-446c6abc` și butonul **Copy**. Pe `/c/clip886b7534` (`390×844`), bounty-ul nou creat (*Neon Hearts clip challenge*) a fost selectat automat; formularul a acceptat linkul TikTok valid și a respins `https://vimeo.com/12345` (`Only TikTok, Instagram or YouTube links work here.`), fără bug-uri de flux. |
| **E5** | Review clipuri (`/bounties/<id>`) | **PASS** | Pe `/bounties/bounty-446c6abc`, clipul trimis în E4 a fost listat și aprobat (**Approve**); `Budget spent` a crescut de la `$0.00 of $500` la `$100.00 of $500`, iar bannerul Undo a afișat corect `@luna.edits set to Approved.`. |
| **E6** | Raport (`/bounties/<id>/report`) | **PASS** | KPI-urile și cele 2 grafice Recharts (`svg.recharts-surface`) s-au randat pe `/bounties/bounty-1/report`; `/bounties/bounty-446c6abc/report` s-a încărcat curat. Notă: ruta `/report` nu este definită (randă fallback-ul *Page not found*). |
| **Închidere** | Overview (`/`) | **PASS** | Click pe **Overview** din sidebar a revenit curat pe `/`. |

## Bug-uri remediate

1. **Link de clipper (`/c/<token>?bounty=<id>`) + Copy pe pagina bounty-ului**
   - **Locație:** [`frontend/src/pages/bounties/detail.tsx`](file:///home/stefanlv/hackathon/release_room_public/frontend/src/pages/bounties/detail.tsx#L186-L205)
   - **Remediere:** Afișare `<Link to={clipperPath}>` (folosind token-ul din prima submisie sau `clip886b7534` ca fallback) și buton **Copy** cu feedback vizual.

2. **Selectarea bounty-ului corect pe pagina clipperului (`/c/<token>`)**
   - **Locație:** [`frontend/src/pages/clipper/index.tsx`](file:///home/stefanlv/hackathon/release_room_public/frontend/src/pages/clipper/index.tsx#L222-L234) și [`backend/src/services.ts`](file:///home/stefanlv/hackathon/release_room_public/backend/src/services.ts#L176-L182)
   - **Remediere:** `getClipperHome` ordonează bounty-urile active cu cel mai nou primul (`ORDER BY rowid DESC`), iar `ClipperPage` citește `?bounty=` din `useSearchParams()` cu fallback la `bounties[0]`.

3. **Status corect în bannerul Undo din `BountyDetailPage`**
   - **Locație:** [`frontend/src/pages/bounties/detail.tsx`](file:///home/stefanlv/hackathon/release_room_public/frontend/src/pages/bounties/detail.tsx#L41-L65) și [`frontend/src/pages/bounties/detail.tsx`](file:///home/stefanlv/hackathon/release_room_public/frontend/src/pages/bounties/detail.tsx#L276-L281)
   - **Remediere:** Starea `undo` reține noul status (`next: 'approved' | 'rejected'`), iar bannerul randează `t('detail.' + undo.next)`.

## Observații non-blocante

- **E1 KPI labels:** [`frontend/src/pages/overview/index.tsx`](file:///home/stefanlv/hackathon/release_room_public/frontend/src/pages/overview/index.tsx#L108-L156) afișează `Approved views`, `Streaming lift`, `Budget paid`, `Effective CPM` (față de formularea din `pitch/demo.md`: hook ales, bounty activ, views totale, lift streaming).
- **Ruta `/report`:** [`frontend/src/App.tsx`](file:///home/stefanlv/hackathon/release_room_public/frontend/src/App.tsx#L35-L41) definește doar `bounties/:id/report`; navigarea directă pe `/report` afișează pagina 404 (`EmptyState`).
