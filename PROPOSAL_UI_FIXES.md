# Proposal: UI & Functional Fixes (Bounties, Currency, Copilot, Report, How-To, Hooks)

> **Status:** Proposal for review & approval before applying code changes.  
> **Note:** No source files have been modified in this PR. All items below include the exact file paths, root causes, and proposed changes for team/agent discussion.

---

## 1. Bounties Wizard — Step 3 (Platforms) visual overflow
- **File:** `frontend/src/pages/bounties/wizard/index.tsx` (lines 218–234)
- **Problem:** The 3 platform `<fieldset>` cards (`TikTok`, `Instagram`, `YouTube`) use `grid gap-3 sm:grid-cols-2 xl:grid-cols-3` inside the left column (which is already narrowed by the sidebar, Preview card, and Copilot dock). As a result, `"Enable Instagram"` overflows outside the card border and inputs are cramped.
- **Proposed fix:**
  - Change the outer platform container to `grid grid-cols-1 gap-3` (stacked platform cards).
  - Inside each `<fieldset>`, lay out the 3 numeric inputs (`Rate`, `Min views`, `Max payout`) horizontally with `grid grid-cols-1 gap-2.5 sm:grid-cols-3`.

## 2. Bounties Wizard — Start date can be set in the past
- **File:** `frontend/src/pages/bounties/wizard/index.tsx` (lines 47, 100, 325)
- **Problem:** `<input type="date" value={startDate} ... />` has no `min` attribute, and `stepError` only checks `endDate < startDate`, allowing bounties to start in the past.
- **Proposed fix:**
  - Compute `const today = new Date().toISOString().slice(0, 10);`.
  - Add `min={today}` to the `startDate` input and clamp `endDate` if `endDate < nextStart`.
  - Update `stepError` at step 5 to also reject `startDate < today`.

## 3. Currency conversion / symbol (USD / EUR / RON)
- **Files:**
  - `frontend/src/lib/currency.ts`
  - `frontend/src/components/format.ts` (lines 16–20)
  - `frontend/src/components/AppShell.tsx`
  - `frontend/src/pages/bounties/wizard/index.tsx` (lines 228, 306)
- **Problem:**
  - `fmtMoney()` and `fmtRate()` in `format.ts` hardcode `currency: 'USD'` instead of reading the active currency from `lib/currency.ts`.
  - `formatMoney()` in `currency.ts` formats with the selected currency code without converting from USD (the backend base currency).
  - `AppShell.tsx` does not subscribe to `useCurrency()`, so changing currency in Settings does not re-render pages using `fmtMoney`/`fmtRate`.
  - The Bounties Wizard hardcodes `$` in Step 3 (`Rate $/1k`) and Step 5 (`<span>$</span>`).
- **Proposed fix:**
  - Add base conversion rates from USD (`USD: 1, EUR: 0.92, RON: 4.58`) and `CURRENCY_SYMBOL` (`$`, `€`, `RON`) in `frontend/src/lib/currency.ts`, and apply conversion in `formatMoney()`.
  - Have `fmtMoney()` and `fmtRate()` in `frontend/src/components/format.ts` delegate to `formatMoney()`.
  - Subscribe `AppShell` to `useCurrency()` so currency changes re-render all views immediately.
  - Replace hardcoded `$` in `bounties/wizard/index.tsx` with `CURRENCY_SYMBOL[currency]`.

## 4. "Ask Copilot" button font color
- **File:** `frontend/src/components/AppShell.tsx` (line 194)
- **Problem:** The top-right "Ask Copilot" button uses `text-[var(--fg-2)]` (muted) instead of matching the main foreground text color.
- **Proposed fix:** Change `text-[var(--fg-2)]` to `text-[var(--fg)]`.

## 5. Report charts — axis / margin text readability
- **File:** `frontend/src/pages/report/index.tsx` (lines 19, 190)
- **Problem:** Chart axis labels (`const axis = { fontSize: 11, fill: chart.muted }`) and the baseline `ReferenceLine` label use `chart.muted` (`var(--fg-2)`), which is too dim to read on the dark background.
- **Proposed fix:** Set `fill: 'var(--fg)'` (white in dark mode, high-contrast in light mode) on `axis` and the baseline `ReferenceLine` label.

## 6. How It Works page — remove "Start here / Start now" badge & unify card font colors
- **File:** `frontend/src/pages/howto/index.tsx` (lines 54, 57–161)
- **Problem:**
  - Line 54 renders `<Badge tone="brand">{t("howto.startHere")}</Badge>`, which looks like a broken/non-clickable "Start now" button.
  - Font colors are inconsistent across cards: the first card ("The loop") uses `text-ink-muted` for descriptions, whereas the next cards ("If you are the artist / clipper", "Demo data", "Run it locally") use default `text-[var(--fg)]` on `<li>` items.
- **Proposed fix:**
  - Remove `<Badge tone="brand">{t("howto.startHere")}</Badge>` from the header.
  - Unify body text color across all cards on the page (e.g. `text-[var(--fg)]` or consistent `text-ink-muted` for body items across all cards).

## 7. Hooks / Hook Studio — Launch Bounty button, Hook cards, and Bottom Player
- **7a. "Launch Bounty" button spacing**
  - **File:** `frontend/src/pages/hooks/index.tsx` (lines 37–42)
  - **Problem:** The `<Link to="/bounties/new">` inside the Chosen Hook `Card` header `actions` looks cramped vertically with no top/bottom breathing room.
  - **Proposed fix:** Use `<ButtonLink to="/bounties/new" className="my-1 px-4 py-2">` (or add vertical padding/margin so it sits comfortably inside the card header).
- **7b. Hook cards styling & left border**
  - **File:** `frontend/src/pages/hooks/HookCard.tsx` (lines 11–27, 43–49)
  - **Problem:** `hookTones` applies `border-l-4 border-l-[#8B5CF6|#A855F7|#D946EF]` to each `<article>`, making hook cards look inconsistent with the rest of the app's `<Card>` components.
  - **Proposed fix:** Remove `tone.card` (`border-l-4 ...`) and style hook cards with the standard `glass rounded-[18px] border border-[var(--line-glass)]` look (keeping the active highlight ring/border when playing).
- **7c. Bottom Hook Player cannot resume after pause**
  - **Files:** `frontend/src/pages/hooks/index.tsx` (lines 18–21, 72–73, 89) and `frontend/src/pages/hooks/HookPlayer.tsx` (lines 9–36, 61–71)
  - **Problem:** `HooksPage` tracks only `playingId` and passes `onToggle={stop}` which sets `playingId` to `null`. When paused, `hook` becomes `null`, which sets `disabled={!hook}` on the Play/Pause button and clears the selected hook — so clicking the same button cannot resume playback even though `<audio>` kept `currentTime`.
  - **Proposed fix:**
    - Separate `selectedHookId` from `isPlaying` in `HooksPage` (or pass `hook`, `isPlaying`, `onToggle`, `onEnded` to `HookPlayer`).
    - When pausing, keep `selectedHookId` set and toggle `isPlaying` to `false`.
    - In `HookPlayer`, keep the Play/Pause button enabled whenever `hook !== null` so clicking it toggles between Pause and Resume from the preserved `currentTime`.
