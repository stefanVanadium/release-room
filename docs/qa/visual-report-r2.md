# Visual QA Report — Round 2

- **Base commit:** `3d67a88` (`main`, după ~30 merge-uri)
- **Matrix:** 12 rute × 2 teme (`dark`, `light`) × 2 viewport-uri (`1440×900`, `390×844`) = **48 capturi** în [`docs/qa/r2/`](r2/)
- **Verificări automate (Playwright Chromium):**
  - Overflow orizontal (`scrollWidth > innerWidth`): **0 / 48**
  - Text tăiat neintenționat (`overflow-x: hidden` fără ellipsis): **0 / 48**
  - Erori `console.error`: **0 / 48**
  - Erori HTTP (`>= 400`): **0 / 48**

## Matrice rute verificate

| Rută | Slug | Dark 1440 | Dark 390 | Light 1440 | Light 390 | Overflow / Clipped / Console / HTTP |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `/` | `overview` | OK | OK | OK | OK | 0 / 0 / 0 / 0 |
| `/tracks` | `tracks` | OK | OK | OK | OK | 0 / 0 / 0 / 0 |
| `/hooks` | `hooks` | OK | OK | OK | OK | 0 / 0 / 0 / 0 |
| `/bounties` | `bounties` | OK | OK | OK | OK | 0 / 0 / 0 / 0 |
| `/bounties/new` | `bounties-new` | OK | OK | OK | OK | 0 / 0 / 0 / 0 |
| `/bounties/bounty-1` | `bounty-detail` | OK | OK | OK | OK | 0 / 0 / 0 / 0 |
| `/bounties/bounty-1/report` | `bounty-report` | OK | OK | OK | OK | 0 / 0 / 0 / 0 |
| `/timeline` | `timeline` | OK | OK | OK | OK | 0 / 0 / 0 / 0 |
| `/radar` | `radar` | OK | OK | OK | OK | 0 / 0 / 0 / 0 |
| `/how-to` | `how-to` | OK | OK | OK | OK | 0 / 0 / 0 / 0 |
| `/settings` | `settings` | OK | OK | OK | OK | 0 / 0 / 0 / 0 |
| `/drop` | `drop` | OK | OK | OK | OK | 0 / 0 / 0 / 0 |

## Concluzie

Nicio regresie vizuală (overflow, aliniere, text tăiat, erori consolă sau HTTP) după merge-urile recente (shell colapsabil #122, tema light #124, howto #120, report export #123). Nu au fost necesare patch-uri de cod.
