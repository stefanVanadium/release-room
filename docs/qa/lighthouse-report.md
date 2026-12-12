# Lighthouse Audit Report (Before / After)

- **Branch:** `perf/lighthouse-gemini-laur`
- **Target:** Production build (`vite preview --port 4173 --host 127.0.0.1`) + backend (`DEMO_REPLAY=1`, `:3001`)
- **Tooling:** Lighthouse `13.8.0` via Chromium `1259` (`--headless=new`), categories: `performance, accessibility, best-practices, seo`

## Summary Table (Before -> After)

| Page | Profile | Perf | A11y | BP | SEO | FCP | LCP | TBT | CLS | Unused CSS | Label Mismatches |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/` (Overview) | Mobile | 71 -> **73** | 100 -> 100 | 100 -> 100 | 83 -> **92** | 1.1 s -> **0.8 s** | 2.8 s -> **2.6 s** | 1,260 ms -> **1,190 ms** | 0 -> 0.019 | 49 KiB -> **0 KiB** | 0 -> 0 |
| `/` (Overview) | Desktop | 92 -> **98** | 100 -> 100 | 100 -> 100 | 83 -> **92** | 0.3 s -> **0.2 s** | 1.1 s -> **0.9 s** | 190 ms -> **60 ms** | 0.016 -> 0.016 | 49 KiB -> **0 KiB** | 2 -> **0** |
| `/hooks` (Hooks) | Mobile | 63 -> **68** | 100 -> 100 | 100 -> 100 | 82 -> **91** | 1.1 s -> **0.8 s** | 3.9 s -> **3.5 s** | 1,390 ms -> **1,040 ms** | 0 -> 0 | 47 KiB -> **0 KiB** | 1 -> **0** |
| `/hooks` (Hooks) | Desktop | 99 -> 98 | 100 -> 100 | 100 -> 100 | 82 -> **91** | 0.3 s -> **0.2 s** | 0.8 s -> **0.2 s** | 70 ms -> 120 ms | 0 -> 0 | 47 KiB -> **0 KiB** | 2 -> **0** |
| `/bounties` (Bounties) | Mobile | 66 -> **69** | 100 -> 100 | 100 -> 100 | 82 -> **91** | 1.1 s -> **0.8 s** | 3.6 s -> **3.3 s** | 1,230 ms -> **1,090 ms** | 0 -> 0 | 48 KiB -> **0 KiB** | 0 -> 0 |
| `/bounties` (Bounties) | Desktop | 96 -> **98** | 100 -> 100 | 100 -> 100 | 82 -> **91** | 0.3 s -> **0.2 s** | 0.9 s -> **0.8 s** | 150 ms -> **100 ms** | 0 -> 0 | 48 KiB -> **0 KiB** | 1 -> **0** |
| `/radar` (Radar) | Mobile | 64 -> **69** | 100 -> 100 | 100 -> 100 | 82 -> **91** | 1.1 s -> **0.8 s** | 3.6 s -> **3.1 s** | 1,480 ms -> **1,240 ms** | 0 -> 0 | 47 KiB -> **0 KiB** | 0 -> 0 |
| `/radar` (Radar) | Desktop | 98 -> 98 | 100 -> 100 | 100 -> 100 | 82 -> **91** | 0.3 s -> **0.2 s** | 0.3 s -> **0.2 s** | 110 ms -> 110 ms | 0 -> 0 | 47 KiB -> **0 KiB** | 1 -> **0** |
| `/c/clip886b7534` (Clipper) | Mobile | 52 -> **61** | 100 -> 100 | 100 -> 100 | 83 -> **92** | 1.1 s -> **0.8 s** | 4.1 s -> **4.0 s** | 1,580 ms -> **1,410 ms** | 0.188 -> **0** | 48 KiB -> **0 KiB** | 0 -> 0 |
| `/c/clip886b7534` (Clipper) | Desktop | 95 -> **99** | 100 -> 100 | 100 -> 100 | 83 -> **92** | 0.3 s -> **0.2 s** | 0.9 s -> 0.9 s | 150 ms -> **40 ms** | 0.046 -> **0.001** | 48 KiB -> **0 KiB** | 0 -> 0 |

## Top 3 Fixes Implemented

1. **Render-blocking font CSS bloat & webfont/image CLS (`frontend/src/main.tsx`, `frontend/vite.config.ts`, `frontend/src/pages/overview/index.tsx`, `frontend/src/pages/hooks/index.tsx`)**
   - **Problem:** Importing full `@fontsource/geist` and `@fontsource/jetbrains-mono` weights bundled unused `cyrillic`, `cyrillic-ext`, `greek`, and `vietnamese` subsets and caused Vite to inline 16 base64 fonts into the render-blocking CSS (`109 KB`, ~90% unused), while un-preloaded `geist-latin` fonts caused a `0.188` CLS shift on `/c/clip886b7534` mobile. On `/`, above-the-fold clip thumbnails used `loading="lazy"` (`lcp-discovery-insight`). On `/hooks`, rendering the chosen-hook card and `StarterClipsPanel` above the hooks grid caused a layout shift once `/api/hooks` resolved.
   - **Fix:** Restricted font imports to `latin` and `latin-ext` (covering English & Romanian), cutting `index-*.css` from `109 KB` to `39 KB`; added a Vite `transformIndexHtml` plugin to preload `geist-latin-400` and `geist-latin-500` `.woff2` files; marked above-the-fold Overview cover images `loading="eager"` / `fetchPriority="high"`; moved the chosen-hook summary below the hooks grid.
   - **Impact:** Eliminated `47–50 KiB` unused CSS across all pages, reduced mobile FCP (`1.1 s -> 0.8 s`), eliminated Clipper mobile CLS (`0.188 -> 0`), and kept Hooks CLS at `0`.

2. **Main-thread blocking from WebGL shader loop in `Backdrop` (`frontend/src/components/Backdrop.tsx`)**
   - **Problem:** `<Backdrop />` compiled a 5-octave `fbm` WebGL shader synchronously on mount and ran a continuous 30fps `requestAnimationFrame` loop even on coarse-pointer/mobile viewports, saturating main-thread CPU/GPU work (`TBT 1,230–1,580 ms` on mobile).
   - **Fix:** Replaced WebGL on coarse-pointer/mobile and `prefers-reduced-motion` viewports with a matching CSS radial-gradient ambient glow (`0 ms` JS/WebGL cost), deferred desktop WebGL initialization until browser idle (`requestIdleCallback`), paused draws when `document.hidden`, and reduced shader `SCALE` (`0.33 -> 0.2`) and `fbm` octaves (`5 -> 3`) behind the frosted glass blur.
   - **Impact:** Reduced mobile TBT across all pages (e.g. Hooks `-350 ms`, Radar `-240 ms`, Clipper `-170 ms`, Bounties `-140 ms`) and desktop Overview/Clipper TBT (`190 ms -> 60 ms`, `150 ms -> 40 ms`).

3. **WCAG 2.5.3 `label-content-name-mismatch` & document meta description (`frontend/src/components/ThemeToggle.tsx`, `frontend/src/pages/overview/index.tsx`, `frontend/src/pages/hooks/HookPlayer.tsx`, `frontend/index.html`)**
   - **Problem:** `ThemeToggle`, Overview's `ov-play` hook button, and Hooks' `Restart (0:00)` button used `aria-label` strings that did not include their visible text labels (failing `label-content-name-mismatch` on Overview, Hooks, Bounties, and Radar). `frontend/index.html` also lacked `<meta name="description">`.
   - **Fix:** Prefixed `ThemeToggle`'s `aria-label` with its visible label (`${label} — ${action}`), replaced overriding `aria-label`s on `ov-play` and `Restart (0:00)` with `<span className="sr-only">` prefixes so the accessible name always contains the visible text, and added `<meta name="description">` to `frontend/index.html`.
   - **Impact:** Eliminated all `label-content-name-mismatch` failures (`0` across all 10 audits) and raised SEO from `82–83` to `91–92` (remaining SEO item is `robots.txt` returning the SPA HTML shell on `vite preview`).
