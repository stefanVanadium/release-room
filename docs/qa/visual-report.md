# QA Vizual — Release Room

- **Commit testat:** `ebe2356` (`qa/gemini-cosmo-visual`)
- **Total capturi:** 48 PNG-uri (`12` rute × `2` teme × `2` viewport-uri) în `docs/qa/`
- **Verificări automate (Playwright):** `0` erori JS (`console.error` / `pageerror`), `0` erori HTTP `>= 400`, `0` overflow orizontal pe document (`scrollWidth <= innerWidth`), `0` imagini rupte (`naturalWidth === 0`).

---

## Matrice pagini × temă × viewport

| Pagină | Rută | Dark 1440 | Light 1440 | Dark 390 | Light 390 |
| --- | --- | --- | --- | --- | --- |
| Overview | `/` | `overview-dark-1440.png` (lowContrast) | `overview-light-1440.png` (lowContrast) | `overview-dark-390.png` (overlap, lowContrast) | `overview-light-390.png` (overlap, lowContrast) |
| Hooks | `/hooks` | `hooks-dark-1440.png` (overlap, lowContrast) | `hooks-light-1440.png` (overlap, lowContrast) | `hooks-dark-390.png` (overlap, layout) | `hooks-light-390.png` (overlap, layout) |
| Bounties | `/bounties` | `bounties-dark-1440.png` (lowContrast) | `bounties-light-1440.png` (lowContrast) | `bounties-dark-390.png` (table-clip, overlap) | `bounties-light-390.png` (table-clip, overlap) |
| New bounty | `/bounties/new` | `bounties-new-dark-1440.png` (lowContrast) | `bounties-new-light-1440.png` (lowContrast) | `bounties-new-dark-390.png` (overlap) | `bounties-new-light-390.png` (overlap) |
| Bounty detail | `/bounties/bounty-1` | `bounty-detail-dark-1440.png` (lowContrast) | `bounty-detail-light-1440.png` (badge-contrast) | `bounty-detail-dark-390.png` (overlap, stray-check) | `bounty-detail-light-390.png` (badge-contrast, overlap) |
| Campaign report | `/bounties/bounty-1/report` | `bounty-report-dark-1440.png` (chart-overlap) | `bounty-report-light-1440.png` (chart-overlap, badge-contrast) | `bounty-report-dark-390.png` (chart-overlap) | `bounty-report-light-390.png` (chart-overlap, badge-contrast) |
| Timeline | `/timeline` | `timeline-dark-1440.png` (dup-tasks) | `timeline-light-1440.png` (dup-tasks, badge-contrast) | `timeline-dark-390.png` (text-overlap, dup-tasks) | `timeline-light-390.png` (text-overlap, badge-contrast) |
| Sound Radar | `/radar` | `radar-dark-1440.png` (lowContrast) | `radar-light-1440.png` (lowContrast) | `radar-dark-390.png` (header/truncate, overlap) | `radar-light-390.png` (header/truncate, overlap) |
| How it works | `/how-to` | `how-to-dark-1440.png` (lowContrast) | `how-to-light-1440.png` (lowContrast) | `how-to-dark-390.png` (overlap) | `how-to-light-390.png` (overlap) |
| Settings | `/settings` | `settings-dark-1440.png` (lowContrast) | `settings-light-1440.png` (lowContrast) | `settings-dark-390.png` (overlap) | `settings-light-390.png` (overlap) |
| Clipper | `/c/clip886b7534` | `clipper-dark-1440.png` (lowercase-select) | `clipper-light-1440.png` (badge-contrast) | `clipper-dark-390.png` (lowercase-select) | `clipper-light-390.png` (badge-contrast) |
| Live Drop | `/drop` | `drop-dark-1440.png` (lowContrast) | `drop-light-1440.png` (lowContrast) | `drop-dark-390.png` (lowContrast) | `drop-light-390.png` (lowContrast) |

---

## Bug-uri găsite

### 1. [HIGH] `Preview player` sticky se suprapune peste cardurile de hook
- **Pagină / Viewport / Temă:** `/hooks` · `1440x900` & `390x844` · `dark` & `light`
- **Captură:** [hooks-dark-1440.png](./hooks-dark-1440.png), [hooks-dark-390.png](./hooks-dark-390.png)
- **Cod:** `frontend/src/pages/hooks/index.tsx:92`
- **Owner:** `gemini@alex`
- **Descriere:** Wrapper-ul `<div className="sticky bottom-3 z-20">` plutește peste cardurile de hook (#5/#6 pe desktop, #2 pe mobil), iar fundalul semi-transparent `.glass` lasă textul și butoanele cardurilor de dedesubt să se suprapună vizual peste player (confirmat și de DOM check între `Play`, `0:00` și slider).

### 2. [HIGH] Pe mobil (`390px`), sertarul Copilot se suprapune peste sidebar și acoperă `ThemeToggle`, iar `LanguageSelect` este tăiat
- **Pagină / Viewport / Temă:** Toate rutele din `AppShell` · `390x844` · `dark` & `light`
- **Captură:** [overview-dark-390.png](./overview-dark-390.png), [bounties-dark-390.png](./bounties-dark-390.png), [settings-light-390.png](./settings-light-390.png)
- **Cod:** `frontend/src/index.css:210-252`, `frontend/src/components/LanguageSelect.tsx:7-15`, `frontend/src/components/AppShell.tsx:184-185`
- **Owner:** `gemini` (AppShell / `LanguageSelect`) & `gpt@cosmo` (Copilot `.cop-slot`)
- **Descriere:**
  - La `@media (max-width: 1100px)`, `.cop-slot` are `position: fixed; right: 12px; bottom: 12px; width: 340px;`. Pe `390px`, cutia Copilot începe la `x = 38px`, intrând peste sidebar-ul de `64px` (`x = 12..76px`) și acoperind butonul `ThemeToggle` (`y = 778..818`) chiar și când este colapsată (`top = 776px`). În capturile `fullPage`, înălțimea `min(560px, calc(100vh - 24px))` face ca panoul să acopere și conținutul central pe paginile lungi.
  - În sidebar-ul colapsat la `64px` (`max-width: 1320px`), `LanguageSelect` rămâne `w-full px-2` (`48px` lățime), tăind textul `"EN"` în săgeata nativă `<select>`.

### 3. [HIGH] Badge-uri de status ilizibile în Light Mode (`Approved`, `Submitted`, `Rejected`, `Active`, `Ended`, `required`)
- **Pagină / Viewport / Temă:** `/bounties`, `/bounties/bounty-1`, `/bounties/bounty-1/report`, `/timeline`, `/c/clip886b7534` · `1440x900` & `390x844` · `light`
- **Captură:** [bounty-detail-light-1440.png](./bounty-detail-light-1440.png), [bounty-report-light-1440.png](./bounty-report-light-1440.png), [timeline-light-1440.png](./timeline-light-1440.png), [clipper-light-1440.png](./clipper-light-1440.png)
- **Cod:** `frontend/src/components/Badge.tsx:4-11`
- **Owner:** `gemini` (componenta comună `Badge`)
- **Descriere:** `Badge` folosește culori pastel de dark mode (`text-emerald-400`, `text-amber-400`, `text-rose-400`) pe fundal translucid (`*/15`) fără variante pentru `[data-theme='light']`. Contrast măsurat pe `light`: `Approved` = `1.52:1`, `Submitted` = `1.35:1` (sub minimul WCAG AA de `4.5:1`).

### 4. [MEDIUM] Timeline: suprapunere text peste badge-ul `required` pe `390px` și task-uri duplicate din toate release-urile
- **Pagină / Viewport / Temă:** `/timeline` · `390x844` (overlap) & `1440x900`/`390x844` (duplicate) · `dark` & `light`
- **Captură:** [timeline-dark-390.png](./timeline-dark-390.png), [timeline-light-1440.png](./timeline-light-1440.png)
- **Cod:** `frontend/src/pages/timeline/index.tsx:41-65`, `frontend/src/pages/timeline/index.tsx:78-85`
- **Owner:** `gemini@alex`
- **Descriere:**
  - `TaskRow` aliniază într-un singur rând `flex` fără wrap: checkbox (`28px`), titlu (`flex-1`), `Badge` (`required`) și offset (`w-14`). Pe `390px`, titlul este comprimat la ~33px lățime, iar cuvinte precum `"clipping"`, `"approved"`, `"report"` se suprapun peste pilula `⚠ required`.
  - `TimelinePage` randează toate cele 42 de task-uri din `/api/timeline` fără filtrare pe release (`23 / 42 done`), afișând fiecare task de 3 ori la rând.

### 5. [MEDIUM] Bounties pe mobil (`390px`): tabelul taie coloanele `Platforms`, `Budget` și `Ends`
- **Pagină / Viewport / Temă:** `/bounties` · `390x844` · `dark` & `light`
- **Captură:** [bounties-dark-390.png](./bounties-dark-390.png)
- **Cod:** `frontend/src/pages/bounties/index.tsx:62`, `frontend/src/components/Table.tsx:14-15`
- **Owner:** `gpt@alex`
- **Descriere:** `BountiesPage` folosește exclusiv `<Table>` fără variantă card pe mobil (spre deosebire de `BountyDetailPage`). Pe `390px`, coloana `Platforms` este tăiată la jumătatea cuvintelor (`Instagra`, `YouTub`), iar `Budget` și `Ends` sunt complet ascunse în afara zonei vizibile.

### 6. [MEDIUM] Hooks: buton `Launch bounty` pe 2 rânduri pe `390px`, bare de scor comprimate și 3 carduri marcate `Chosen`
- **Pagină / Viewport / Temă:** `/hooks` · `390x844` & `1440x900` · `dark` & `light`
- **Captură:** [hooks-dark-390.png](./hooks-dark-390.png), [hooks-dark-1440.png](./hooks-dark-1440.png)
- **Cod:** `frontend/src/pages/hooks/index.tsx:24,39-44`, `frontend/src/pages/hooks/HookCard.tsx:54,64-75`
- **Owner:** `gemini@alex`
- **Descriere:**
  - Link-ul `Launch bounty` nu are `whitespace-nowrap shrink-0`, rupându-se pe 2 linii într-o pilulă ovală pe `390px`.
  - Grid-ul `grid-cols-2` din `HookCard` cu `dt.w-14` și `span.w-7` lasă barele de scor reduse la ~6-10px pe `390px`.
  - `/api/hooks` returnează 7 hook-uri din mai multe release-uri, cu 3 marcate `chosen: true` (`hook-1`, `hook-5`, `hook-7`), așa că 3 carduri afișează `Chosen`, dar banner-ul de sus arată doar primul.

### 7. [MEDIUM] Report: eticheta `baseline` se suprapune peste linia graficului `Streaming vs baseline`
- **Pagină / Viewport / Temă:** `/bounties/bounty-1/report` · `1440x900` & `390x844` · `dark` & `light`
- **Captură:** [bounty-report-light-1440.png](./bounty-report-light-1440.png)
- **Cod:** `frontend/src/pages/report/index.tsx:186-191`
- **Owner:** `gemini@laur`
- **Descriere:** `ReferenceLine` folosește `position: 'insideTopLeft'`, astfel textul `baseline` se suprapune direct peste curba stream-urilor în zona `9K`.

### 8. [MEDIUM] Sound Radar (`390px`): header-ul `Sound map` înghesuit și titluri trunchiate în `Recent highlights`
- **Pagină / Viewport / Temă:** `/radar` · `390x844` · `dark` & `light`
- **Captură:** [radar-light-390.png](./radar-light-390.png)
- **Cod:** `frontend/src/pages/radar/SoundMap.tsx:91-107`, `frontend/src/components/Card.tsx:21`, `frontend/src/pages/radar/index.tsx:20-34,93-101`
- **Owner:** `gemini@laur`
- **Descriere:**
  - Header-ul cardului `Sound map` nu permite wrap între titlu și legenda din `actions`, comprimând titlul pe 2 linii strâmte în stânga.
  - În `Recent highlights`, componenta `Delta` se înfășoară pe 2 rânduri și ocupă ~65% din rând, tăind titlurile la `"Trending so..."`.

### 9. [LOW] Bounty detail: iconiță `✓` solitară pe clipurile aprobate
- **Pagină / Viewport / Temă:** `/bounties/bounty-1` · `390x844` & `1440x900` · `dark` & `light`
- **Captură:** [bounty-detail-dark-390.png](./bounty-detail-dark-390.png), [bounty-detail-light-1440.png](./bounty-detail-light-1440.png)
- **Cod:** `frontend/src/pages/bounties/detail.tsx:114-116,255`
- **Owner:** `gpt@alex`
- **Descriere:** Pentru rândurile `approved`, coloana `actions` randează doar `<Check className="ml-auto h-4 w-4 ...">` fără etichetă; pe mobil apare ca un `✓` izolat în colțul dreapta-jos al cardului.

### 10. [LOW] Contrast `--fg-3`, badge-uri `#1..#4` în Light Mode și platformă lowercase în Clipper
- **Pagină / Viewport / Temă:** Global (`--fg-3`), `/` (`light`), `/c/clip886b7534` (`dark` & `light`)
- **Captură:** [overview-light-1440.png](./overview-light-1440.png), [clipper-light-1440.png](./clipper-light-1440.png)
- **Cod:** `frontend/src/index.css:10,50`, `frontend/src/pages/overview/overview.css:373-382`, `frontend/src/pages/clipper/index.tsx:155-157`
- **Owner:** `gemini`
- **Descriere:**
  - `--fg-3` (`#6f6880` dark -> `3.74:1`, `#8d86a0` light -> `3.11:1`) este sub `4.5:1` pentru texte mici (`⌘J`, headere de tabel, `Preview`, `Suggestions for this page`).
  - Badge-urile `#1`..`#4` (`.ov-th-rk`) au `color: #fff; opacity: 0.85` fără fundal, rezultând `1.12:1` contrast pe colțul deschis al thumbnail-urilor în Light Mode.
  - În `ClipperPage`, `<select>`-ul de platformă afișează `p.platform` lowercase brut (`tiktok — $2/1k views`) în loc de numele formatat (`TikTok`).
