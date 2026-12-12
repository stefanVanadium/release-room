# Propuneri UI, contrast și consistență vizuală (pentru dezbatere în echipă)

Acest PR nu modifică codul aplicației — adună observațiile de UI/contrast pentru a decide împreună ce schimbări aplicăm pe `main`.

---

## 1. Creare Bounty — pasul `3 Platforms`
- **Fișier:** `frontend/src/pages/bounties/wizard/index.tsx` (`NumInput`, liniile 206–226, 400–409)
- **Problema:**
  - Input-urile numerice (`Rate $/1k`, `Min views`, `Max payout`) nu au background explicit când sunt active (preiau griul default al browserului în dark mode), iar când sunt dezactivate (`Instagram`, `YouTube`) folosesc `disabled:bg-canvas` (`#0b0910`), care este prea închis.
  - Săgețile native de la `type="number"` (spinners) rămân vizibile cu fundal gri și se înghesuie/suprapun cu valorile (`1.2`, `1000`, `120`, `500`) în grid-ul pe 2 coloane.
- **Propunere:**
  - Fundal coerent cu tema (`bg-[var(--glass-2)]` activ, `disabled:bg-[var(--glass)] disabled:opacity-50` dezactivat).
  - Ascunderea spinnerelor native pe `NumInput` (`[appearance:textfield]` + `::-webkit-inner-spin-button` / `::-webkit-outer-spin-button`) pentru un aliniament curat al numerelor.

## 2. Pagina Report — hover pe grafice (`Tooltip`)
- **Fișier:** `frontend/src/pages/report/index.tsx` (`tooltipStyle`, liniile 19–27, 142–147, 171–176)
- **Problema:**
  - Tooltip-ul de pe grafice folosește `background: 'var(--bg)'` (`#0b0910`) și `border: '1px solid var(--line-glass)'` (`rgba(220, 200, 255, 0.08)`), rezultând un hover extrem de întunecat și greu de distins peste card.
- **Propunere:**
  - Folosirea unui fundal ușor ridicat față de canvas (ex. `rgb(var(--surface) / 0.96)` sau un token dedicat `--tooltip-bg`), cu border `var(--edge)` și o umbră discretă, astfel încât să fie lizibil atât pe dark cât și pe light.

## 3. Pagina Report — hover pe `Top clippers`
- **Fișier:** `frontend/src/components/Table.tsx` (linia 27)
- **Problema:**
  - Rândurile din tabel folosesc `hover:bg-[var(--glass-2)]`. În dark mode, `--glass-2` este `rgba(255, 255, 255, 0.04)`, iar fundalul la hover pare prea închis / abia sesizabil.
- **Propunere:**
  - Ajustarea ușoară a nuanței de hover pe rândurile de tabel (un token dedicat sau o opacitate puțin mai mare, ex. `rgba(255, 255, 255, 0.08)` în dark și o tentă subtilă mov/gri în light), vizibilă clar fără să sară inutil în evidență.

## 4. Audit general de contrast (dark & light mode)
- **Fișiere:** `frontend/src/index.css` (tokeni `--glass`, `--glass-2`, `--line-glass`, `--edge`), `Table.tsx`, `Kpi.tsx`, `AppShell.tsx`, `Button.tsx` + pagini cu clase rămase din tema veche (`bg-white`, `hover:bg-canvas`).
- **Problema:**
  - În mai multe zone contrastul dintre starea normală și hover/disabled/border este prea mic (nu se observă ușor), iar în câteva pagini au rămas clase `bg-white` / `hover:bg-canvas` (ex. `overview/index.tsx`, `bounties/detail.tsx`, `bounties/wizard/index.tsx`, `hooks/index.tsx`, `timeline/index.tsx`, `clipper/index.tsx`, `drop/index.tsx`).
- **Propunere:**
  - Un pas mic de calibrare a tokenilor de suprafață/hover/border în `index.css` (schimbări subtile de nuanță, fără contrast agresiv) și înlocuirea claselor hardcoded `bg-white` / `hover:bg-canvas` cu tokenii temei Lilac Glass.

## 5. Pagina Overview — border-ul din header-ul de sus (titlu, artist, release)
- **Fișier:** `frontend/src/pages/overview/index.tsx` (linia 167)
- **Problema:**
  - Secțiunea hero folosește `sky-vivid` (clasă ne-definită în tema curentă) și `border border-white/40`: în dark mode border-ul nu se observă bine / arată neintegrat, iar în light mode nu mai arată la fel de bine ca înainte.
- **Propunere:**
  - Alinierea secțiunii hero la stilul `.glass` (ca restul cardurilor din Lilac Glass) sau definirea unui stil dedicat de hero care să arate curat și echilibrat atât în dark, cât și în light mode.

## 6. Pagina How it works — numerele nu sunt centrate în cerc
- **Fișier:** `frontend/src/pages/howto/index.tsx` (linia 58)
- **Problema:**
  - Cifrele `1..5` din badge-urile circulare (`h-6 w-6 rounded-full ... font-mono`) nu sunt centrate optic în cerc (apar ușor decalate vertical).
- **Propunere:**
  - Adăugarea `leading-none` (și eventual ajustarea fontului/line-height-ului pentru `font-mono` în cerc) pentru centrare exactă.

## 7. Inconsistențe pe butoane și link-uri de acțiune
- **Fișiere:**
  - `frontend/src/pages/overview/index.tsx` (linia 126 — `Hook Studio`; linia 204 — `Launch bounty`)
  - `frontend/src/pages/bounties/wizard/index.tsx` (link-ul `All bounties` din header)
  - `frontend/src/pages/bounties/detail.tsx` (liniile 146–147 — `All bounties`, `Report`)
  - `frontend/src/pages/report/index.tsx` (linia 79 — `All clips`)
- **Problema:**
  - `Hook Studio` în Overview are un stil (dreptunghi cu `border-line bg-white`).
  - `Launch bounty` în Overview are alt stil (dreptunghi `rounded bg-brand`, arată neintegrat față de restul paginii).
  - `All bounties` în wizard-ul de bounty arată complet diferit — este simplu text fără casetă/buton propriu-zis, spre deosebire de `All clips` (pill button în Report) sau `All bounties` din Bounty detail (buton dreptunghiular cu border).
- **Propunere:**
  - Folosirea aceleiași componente / acelorași variante de buton (`Button` sau un `LinkButton` / clase comune din `Button.tsx`: primary pill, secondary glass pill, ghost) peste tot pentru acțiunile din header și CTA-uri.
