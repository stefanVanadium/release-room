# Propuneri de revizie & îmbunătățiri (laur)

> **Status:** Propunere pentru dezbatere în echipă. **Nu s-a modificat niciun fișier de cod** — așteptăm acordul tuturor înainte de implementare.

## 1. Consistență vizuală + pagina *How it works* (`/how-to`)
- Unele texte și casete au stiluri diferite de la o pagină la alta; ar trebui păstrat un stil vizual uniform în toată aplicația, cu atenție specială pe pagina *How it works* (`frontend/src/pages/howto/index.tsx`).
- Pe *How it works*, eliminăm paragraful de jos de tot cu `Next: start with the hook, or jump to the live campaign and the release checklist.` (`frontend/src/pages/howto/index.tsx`, L163–167).

## 2. Revizie completă pe Bounties (`frontend/src/pages/bounties/`)
- Butoanele de `Approve` / `Reject` apar neregulat în tabel, pe poziții/coloane diferite (ba la stânga, ba la dreapta).
- La unele submisii, după ce se dă `Approve`, apare tot `Reject` — întreg fluxul de review pare buggy și necesită o revizie completă.

## 3. Creare Bounty — slider-ul de buget (`/bounties/new`, pasul Budget)
- Când se setează un `maxPayout` foarte mare, slider-ul de la tab-ul de buget nu acoperă tot bugetul necesar.
- **Propunere:** scala slider-ului să fie relativă la cel mai mare `maxPayout` / buget necesar și să existe și opțiunea de valoare custom (input numeric liber).

## 4. Creare Bounty — setarea datei (`/bounties/new`)
- Lipsește din interfață selecția perioadei campaniei (`startsAt` / `endsAt` sunt hardcodate în `frontend/src/pages/bounties/wizard/index.tsx`, L101–112, la `now` și `now + 14 zile`).
- **Propunere:** adăugare câmpuri de dată (start / end) în wizard.

## 5. Animația de hover pe casetele cu date (toate paginile)
- Animația actuală de „ridicare” (`hover:-translate-y-0.5`) de pe casetele cu date nu e ok; apare în 3 locuri în aplicație:
  - `frontend/src/components/Kpi.tsx` (L5) — toate casetele KPI (Overview, Bounties detail, Report: *Views*, *Effective CPM*, etc.)
  - `frontend/src/pages/hooks/HookCard.tsx` (L23) — cardurile de hook din Hook Studio
  - `frontend/src/pages/radar/index.tsx` (L52) — cardurile de sunete din Sound Radar
- **Propunere:** scoaterea `hover:-translate-y-0.5` din toate aceste 3 locuri și înlocuirea cu o tranziție foarte subtilă și smooth care doar închide ușor la culoare fundalul la hover (uniform pe toate paginile).
