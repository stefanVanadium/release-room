# Release Room — Prezentare (Hackstage Dec 2026)

---

## Slide 1 — Release Room
**Un singur cockpit pentru lansarea unei piese: de la hook la views verificate și lift în streaming.**

![Overview](screenshots/overview.png)

- **Pentru cine:** echipele de marketing ale caselor de discuri (labels) și managerii de artiști.
- **Ce face:** încarci piesa → alegi hook-ul și generezi Starter Clips → lansezi un clipping bounty (cu 2–3 sunete și co-funding opțional de la brand/sponsor) → clipperii trimit clipuri fără cont → aprobi cu scor anti-bot → vezi CPM-ul efectiv și lift-ul în streaming.
- **Poziționare:** footage real al artistului & creatorilor, fără AI-slop, in-house (fără comisioane de 10–30% la intermediari).

---

## Slide 2 — Problema
**84% din piesele intrate în Billboard Global 200 au devenit virale întâi pe TikTok** — dar promovarea unei lansări e încă ruptă în 7 tool-uri și Excel:

- Alegerea fragmentului (hook) se face după ureche, fără scor pe segmente și fără materiale gata de dat creatorilor.
- Campaniile de clipping sunt gestionate manual în DM-uri și spreadsheet-uri, fără transparență pe sunete sau sponsori.
- Bugetele se ard pe views umflate (boți, conturi noi, views grupate sub plafon).
- Nu există o legătură directă între banii dați pe clipuri, orașele unde prinde sunetul și creșterea reală în streaming.

---

## Slide 3 — Soluția: Bucla completă în 5 pași
Fiecare ecran îl hrănește automat pe următorul:

1. **Tracks & Overview (`/tracks`, `/`)** — multi-track cu upload WAV/MP3 (≤ 25 MB), countdown (T-x) și 4 KPI (hook ales, bounty activ, views, lift streaming).
   ![Tracks](screenshots/tracks.png)
2. **Hook Studio (`/hooks`)** — analiză `librosa` pe ferestre exacte (`0:42–0:57`), scor pe 100 + **Starter Clips** auto-randate direct din hook.
   ![Hook Studio](screenshots/hooks.png)
3. **Bounty Wizard (`/bounties/new`)** — precompletat din hook: 2–3 sunete, rate/1k views, plafoane pe platformă, buget cu auto-stop și opțional **brand/sponsor co-funding**.
   ![Bounty Wizard](screenshots/bounty-new.png)
4. **Portal Clipper (`/c/:token`)** — mobile-first, fără cont: trimiți clipuri, citești mesajele pe bounty, primești feedback/reacții pe clip și vezi clasamentul + **Clip of the week**.
   ![Portal Clipper](screenshots/clipper.png)
5. **Review, Raport & Sound Radar (`/bounties/:id`, `/report`, `/radar`)** — aprobare umană cu bot-score, defalcare `bySound` & sponsor, plus **Where it's hot** (orașe cu momentum care precompletează un bounty nou).
   ![Campaign Report](screenshots/bounty-report.png) ![Sound Radar](screenshots/radar.png)

---

## Slide 4 — Protecția bugetului, AI Copilot & UX fără fricțiune
- **Anti-fraudă integrată:** fiecare clip primește bot-score și flag-uri automate (raport like/views anormal, cont nou, views grupate exact sub plafon).
- **Control uman:** aprobarea declanșează payout-ul și actualizează bugetul cheltuit live; respingerea nu consumă buget.
- **AI Copilot cu ConfirmCard:** execută acțiuni din chat (ex. `draft_brief`, `post_bounty_message`, aprobări în lot), dar cere obligatoriu confirmare explicită înainte de orice scriere în DB.
- **Validare instantă la clipper:** linkurile din domenii nepermise sunt respinse pe loc; statusul trece live din *estimat* în *plătit*.

---

## Slide 5 — Ce rulează azi vs. ce e simulat
| Componentă | Status în demo | În producție |
| --- | --- | --- |
| Backend API + SQLite (`./dev start`) | **Real** — Fastify + SQLite, validare strictă Zod + magic-bytes/25 MB pe upload audio | Deploy cloud multi-label |
| Hook Studio + Audio Analysis | **Real** — worker Python `librosa` + player pe fereastră exactă + Starter Clips auto-rendered | Procesare async pe upload cloud |
| Bounty, Sponsor, Portal `/c/:token` & Raport | **Real** — calcule, plafoane, auto-stop, `bySound`, mesaje, feedback, clasament | Plăți automate (Stripe Connect Express) |
| AI Copilot | **Real** — tool-calling pe SQLite live cu `ConfirmCard` obligatoriu (`draft_brief`, `post_bounty_message`) | Context complet pe catalogul labelului |
| Views, bot scores & payouts | **Mock determinist** — seed complet pentru lansarea demo, fără chei social API live | TikTok Display API / IG Graph API + Spotify/Apple Analytics |

---

## Slide 6 — De ce acum & Next Steps
- **Impact imediat:** înlocuiește 7 tool-uri cu un singur flux end-to-end, construit pe regulile reale ale pieței de clipping.
- **Model de business:** SaaS B2B pentru labels (abonament lunar / per lansare), fără taxă pe volumul creatorilor proprii, cu suport nativ pentru brand co-funding.
- **Următorii pași post-hackathon:** integrare TikTok/IG API pentru views verificate, plăți automate către clipperi (Stripe Connect Express cu KYC + hold 7 zile), roluri de echipă & catalog multi-label.
