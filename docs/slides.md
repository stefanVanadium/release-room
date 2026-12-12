# Release Room — Prezentare (Hackstage Dec 2026)

---

## Slide 1 — Release Room
**Un singur cockpit pentru lansarea unei piese: de la hook la views verificate și lift în streaming.**

- **Pentru cine:** echipele de marketing ale caselor de discuri (labels) și managerii de artiști.
- **Ce face:** alegi hook-ul din piesă → lansezi un clipping bounty pe sunetul respectiv → clipperii trimit clipuri fără cont → aprobi cu scor anti-bot → vezi CPM-ul efectiv și lift-ul în streaming.
- **Poziționare:** footage real al artistului & creatorilor, fără AI-slop, in-house (fără comisioane de 10–30% la intermediari).

---

## Slide 2 — Problema
**84% din piesele intrate în Billboard Global 200 au devenit virale întâi pe TikTok** — dar promovarea unei lansări e încă ruptă în 7 tool-uri și Excel:

- Alegerea fragmentului (hook) se face după ureche, fără scor pe segmente.
- Campaniile de clipping sunt gestionate manual în DM-uri și spreadsheet-uri.
- Bugetele se ard pe views umflate (boți, conturi noi, views grupate sub plafon).
- Nu există o legătură directă între banii dați pe clipuri și creșterea reală în streaming.

---

## Slide 3 — Soluția: Bucla completă în 5 pași
Fiecare ecran îl hrănește automat pe următorul:

1. **Overview (`/`)** — cockpitul lansării: piesa, countdown (T-x), 4 KPI (hook ales, bounty activ, views, lift streaming).
2. **Hook Studio (`/hooks`)** — ascultare exactă pe ferestre (ex. `0:42–0:57`) + scor pe 100 (hook, energy, lyric, trend).
3. **Bounty Wizard (`/bounties/new`)** — precompletat din hook: rate/1k views, prag minim, plafon pe clip, buget cu auto-stop.
4. **Pagina Clipperului (`/c/<token>`)** — mobile-first, fără cont și fără app: lipești linkul TikTok/IG/YT și vezi câștigul estimat.
5. **Review & Raport (`/bounties/:id` & `/report`)** — aprobare umană cu bot-score + effective CPM, top clipperi și lift vs baseline 28 zile.

---

## Slide 4 — Protecția bugetului & UX fără fricțiune
- **Anti-fraudă integrată:** fiecare clip primește bot-score și flag-uri automate (raport like/views anormal, cont nou, views grupate exact sub plafon).
- **Control uman:** aprobarea declanșează payout-ul și actualizează bugetul cheltuit; respingerea nu consumă buget.
- **Validare instantă la clipper:** linkurile din domenii nepermise sunt respinse pe loc; statusul trece live din *estimat* în *plătit*.

---

## Slide 5 — Ce rulează azi vs. ce e simulat
| Componentă | Status în demo | În producție |
| --- | --- | --- |
| Dashboard + API + SQLite (`./dev start`) | **Real**, local, determinist | Deploy cloud multi-label |
| Hook Studio + Audio windowing | **Real** (player pe fereastră exactă + scoruri) | Analiză audio automată pe upload |
| Bounty Wizard + Review + Payout logic | **Real** (calcule, plafoane, auto-stop, status live) | Plăți automate (Stripe Connect / Wise) |
| Views & Streaming lift | **Mock determinist** (seed complet) | TikTok Display API / IG Graph API + Spotify/Apple Analytics |
| AI Copilot | **Real** (cu fallback sigur dacă cheia/API-ul pică) | Context complet pe catalogul labelului |

---

## Slide 6 — De ce acum & Next Steps
- **Impact imediat:** înlocuiește 7 tool-uri cu un singur flux end-to-end, construit pe regulile reale ale pieței de clipping.
- **Model de business:** SaaS B2B pentru labels (abonament lunar / per lansare), fără taxă pe volumul creatorilor proprii.
- **Următorii pași post-hackathon:** integrare TikTok/IG API pentru views verificate, plăți automate către clipperi, multi-release & roluri de echipă.
