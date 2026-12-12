import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const BASE_URL = process.env.E2E_BASE_URL || 'http://localhost:5173';
const API_URL = process.env.E2E_API_URL || 'http://localhost:3001';

async function loadPlaywright() {
  try {
    return await import('playwright');
  } catch {
    const npxFallback = path.join(
      os.homedir(),
      '.npm/_npx/705bc6b22212b352/node_modules/playwright/index.mjs',
    );
    return await import(pathToFileURL(npxFallback).href);
  }
}

const results = [];
const consoleErrors = [];
const pageErrors = [];
const failedRequests = [];

function record(id, name, status, detail, bugs = []) {
  results.push({ id, name, status, detail, bugs });
  const icon = status === 'PASS' ? 'PASS' : status === 'WARN' ? 'WARN' : 'FAIL';
  console.log(`[${icon}] ${id} ${name}: ${detail}`);
  for (const bug of bugs) {
    console.log(`       BUG: ${bug}`);
  }
}

function attachListeners(page, label) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push({ page: label, url: page.url(), text: msg.text() });
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push({ page: label, url: page.url(), text: err.message });
  });
  page.on('response', (res) => {
    if (res.status() >= 400) {
      failedRequests.push({
        page: label,
        status: res.status(),
        method: res.request().method(),
        url: res.url(),
      });
    }
  });
}

async function sendCopilotMessage(page, text) {
  const dock = page.locator('aside[aria-label="Copilot"]');
  const input = dock.locator('textarea');
  await input.waitFor({ state: 'visible', timeout: 5000 });
  await input.fill(text);
  await input.press('Enter');
}

async function waitCopilotIdle(page, timeout = 15000) {
  const dock = page.locator('aside[aria-label="Copilot"]');
  // Wait briefly for loading state to start if needed, then wait for stop button to disappear
  await page.waitForTimeout(250);
  await dock.locator('button[title="Stop"], button[title="Oprește"]').waitFor({
    state: 'detached',
    timeout,
  });
}

const { chromium } = await loadPlaywright();
const browser = await chromium.launch({ headless: true });

try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    colorScheme: 'dark',
  });
  const page = await context.newPage();
  attachListeners(page, 'desktop');

  let createdBountyId = null;
  let clipperToken = null;

  // ---------------------------------------------------------------------------
  // E1: Overview (/) + Copilot
  // ---------------------------------------------------------------------------
  try {
    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await page.locator('h1.ov-h1').waitFor({ state: 'visible', timeout: 10000 });

    const heroTitle = await page.locator('h1.ov-h1').innerText();
    const sidebarText = await page.locator('aside.app-side').innerText();
    assert.match(heroTitle, /Neon Hearts/i, 'Hero missing Neon Hearts');
    assert.match(sidebarText, /Mara Vane/i, 'Sidebar missing Mara Vane');

    const kpiCount = await page.locator('.ov-stats .ov-st').count();
    assert.equal(kpiCount, 4, `Expected 4 KPIs on Overview, found ${kpiCount}`);

    // Open Copilot via Ctrl+J (Cmd+J equivalent on Linux)
    await page.keyboard.press('Control+j');
    const copilotAside = page.locator('aside[aria-label="Copilot"]');
    const isOpen = await copilotAside.evaluate((el) => el.classList.contains('open'));
    if (!isOpen) {
      await page.getByRole('button', { name: /Ask copilot|Cere copilotului/i }).click();
    }
    await copilotAside.locator('textarea').waitFor({ state: 'visible', timeout: 5000 });

    await sendCopilotMessage(page, 'Ce am de făcut azi pentru lansare?');
    await waitCopilotIdle(page);

    const dockText = await copilotAside.innerText();
    assert.match(
      dockText,
      /reviewing clips|moderare clips|Prioritatea zilei|priority/i,
      `Unexpected Copilot E1 reply: ${dockText}`,
    );
    assert.match(dockText, /Release & KPIs|Release și KPI/i, 'Missing get_release tool chip');
    assert.match(dockText, /Release timeline|Timeline lansare/i, 'Missing list_timeline tool chip');

    record(
      'E1',
      'Overview (/) + Copilot',
      'PASS',
      'Neon Hearts + Mara Vane visible, 4 KPIs rendered, Copilot opened and answered with get_release + list_timeline.',
    );
  } catch (err) {
    record('E1', 'Overview (/) + Copilot', 'FAIL', err.message);
  }

  // ---------------------------------------------------------------------------
  // E2: Hook Studio (/hooks)
  // ---------------------------------------------------------------------------
  try {
    await page.locator('aside.app-side a[href="/hooks"]').click();
    await page.waitForURL('**/hooks', { timeout: 5000 });
    await page.locator('article').first().waitFor({ state: 'visible', timeout: 5000 });

    // Click Play on first hook card
    const firstHookCard = page.locator('article').first();
    const playBtn = firstHookCard.getByRole('button', { name: /Play|Redă/i });
    await playBtn.click();
    await page.waitForTimeout(400);

    const playerText = await page.locator('text=/Preview player|Player previzualizare/i').locator('..').locator('..').innerText().catch(() => '');
    // Verify player picked a hook (no longer "Pick a hook card above")
    const playerEmpty = await page.locator('text=/Pick a hook card above|Alege un hook/i').count();
    assert.equal(playerEmpty, 0, 'HookPlayer did not select the clicked hook');

    // Ask Copilot: Care hook e cel mai bun pentru TikTok?
    await sendCopilotMessage(page, 'Care hook e cel mai bun pentru TikTok?');
    await waitCopilotIdle(page);

    const dock = page.locator('aside[aria-label="Copilot"]');
    let dockText = await dock.innerText();
    assert.match(dockText, /List hooks|Listă hook-uri/i, 'Missing list_hooks tool chip');
    assert.match(dockText, /hook-1/i, 'Copilot did not recommend hook-1');

    // Send Alege-l -> ConfirmCard -> confirm -> choose_hook
    await sendCopilotMessage(page, 'Alege-l');
    await waitCopilotIdle(page);

    const confirmBtn = dock.getByRole('button', { name: /Choose hook|Alege hook-ul/i }).last();
    await confirmBtn.waitFor({ state: 'visible', timeout: 5000 });
    await confirmBtn.click();
    await waitCopilotIdle(page);

    dockText = await dock.innerText();
    assert.match(dockText, /Choose hook|Alege hook-ul/i, 'Missing choose_hook tool chip after confirm');
    assert.match(dockText, /Approved|Aprobat/i, 'ConfirmCard did not transition to Approved');

    record(
      'E2',
      'Hook Studio (/hooks)',
      'PASS',
      `Navigated to /hooks, clicked Play (player active: ${playerText ? 'yes' : 'selected'}), Copilot recommended hook-1 and ConfirmCard executed choose_hook.`,
    );
  } catch (err) {
    record('E2', 'Hook Studio (/hooks)', 'FAIL', err.message);
  }

  // ---------------------------------------------------------------------------
  // E3: Lansare Bounty (Copilot -> ConfirmCard -> /bounties/<id>)
  // ---------------------------------------------------------------------------
  try {
    const dock = page.locator('aside[aria-label="Copilot"]');
    await sendCopilotMessage(page, 'Lansează un bounty de 500 € pe TikTok și Reels');
    await waitCopilotIdle(page);

    const launchConfirmBtn = dock.getByRole('button', { name: /Launch|Lansează/i }).last();
    await launchConfirmBtn.waitFor({ state: 'visible', timeout: 5000 });
    await launchConfirmBtn.click();
    await page.waitForURL(/\/bounties\/(?!new)[^/]+$/, { timeout: 10000 });

    const match = page.url().match(/\/bounties\/([^/]+)$/);
    createdBountyId = match?.[1] ?? null;
    assert.ok(createdBountyId && createdBountyId !== 'new', `Invalid bounty URL: ${page.url()}`);

    const bountyHeading = page.getByRole('main').locator('h1', { hasText: /Neon Hearts/i });
    await bountyHeading.waitFor({ state: 'visible', timeout: 5000 });
    const heading = await bountyHeading.innerText();

    record(
      'E3',
      'Lansare Bounty (Copilot -> /bounties/<id>)',
      'PASS',
      `ConfirmCard launched bounty and navigated to /bounties/${createdBountyId} ("${heading}").`,
    );
  } catch (err) {
    record('E3', 'Lansare Bounty (Copilot -> /bounties/<id>)', 'FAIL', err.message);
  }

  // ---------------------------------------------------------------------------
  // E4: Pagina clipperului (/c/<token>, mobil 390x844)
  // ---------------------------------------------------------------------------
  const e4Bugs = [];
  let mobileContext = null;
  try {
    // First check if /bounties/<id> exposes a /c/<token> link as pitch/demo.md expects
    const clipperLinkCount =
      (await page.locator('a[href*="/c/"]').count()) + (await page.getByText(/\/c\/clip/).count());
    if (clipperLinkCount === 0) {
      e4Bugs.push(
        'BountyDetailPage (frontend/src/pages/bounties/detail.tsx) does not display or provide a copyable clipper link (/c/<token>), contradicting pitch/demo.md E4.',
      );
    }

    // Fallback: obtain a valid seeded clipper token from API so we can test /c/<token>
    const seededRes = await fetch(`${API_URL}/api/bounties/bounty-1`);
    const seededData = await seededRes.json();
    clipperToken = seededData?.submissions?.[0]?.clipper?.token;
    assert.ok(clipperToken, 'Could not obtain seeded clipper token from /api/bounties/bounty-1');

    mobileContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      colorScheme: 'dark',
    });
    const mobilePage = await mobileContext.newPage();
    attachListeners(mobilePage, 'mobile-clipper');

    await mobilePage.goto(`${BASE_URL}/c/${clipperToken}`, { waitUntil: 'networkidle' });
    await mobilePage.locator('h1').waitFor({ state: 'visible', timeout: 5000 });

    const mobileBodyText = await mobilePage.locator('body').innerText();
    // Check which bounty is loaded on /c/<token>
    const expectedNewBountyRes = createdBountyId
      ? await fetch(`${API_URL}/api/bounties/${createdBountyId}`).then((r) => r.json())
      : null;
    if (expectedNewBountyRes && !mobileBodyText.includes(expectedNewBountyRes.title)) {
      e4Bugs.push(
        `ClipperPage (frontend/src/pages/clipper/index.tsx:230) picks home.data?.bounties[0] and backend getClipperHome (backend/src/services.ts:128) returns all active bounties in DB insertion order, so /c/${clipperToken} targets seeded "bounty-1" ("${seededData.title}") instead of the newly created bounty "${expectedNewBountyRes.title}" (${createdBountyId}).`,
      );
    }

    // Submit valid TikTok link
    const urlInput = mobilePage.locator('input[placeholder*="tiktok.com"]');
    const submitBtn = mobilePage.getByRole('button', { name: /Send clip|Trimite clipul/i });
    const validTikTokUrl = `https://www.tiktok.com/@e2eclipper/video/${Date.now()}`;
    await urlInput.fill(validTikTokUrl);
    await submitBtn.click();

    await mobilePage
      .locator('text=/Estimated earning|Câștig estimat/i')
      .waitFor({ state: 'visible', timeout: 5000 });
    const estText = await mobilePage.locator('text=/Estimated earning|Câștig estimat/i').innerText();

    // Submit invalid domain link (https://vimeo.com/12345)
    await urlInput.fill('https://vimeo.com/12345');
    await submitBtn.click();
    await mobilePage
      .locator('text=/Only TikTok, Instagram or YouTube|Sunt acceptate doar linkuri TikTok/i')
      .waitFor({ state: 'visible', timeout: 5000 });
    const rejText = await mobilePage
      .locator('text=/Only TikTok, Instagram or YouTube|Sunt acceptate doar linkuri TikTok/i')
      .innerText();

    record(
      'E4',
      'Pagina clipperului (/c/<token>, 390x844)',
      e4Bugs.length ? 'FAIL' : 'PASS',
      `Valid TikTok submission showed "${estText}" and invalid domain showed "${rejText}", but ${e4Bugs.length} demo-flow bug(s) occurred.`,
      e4Bugs,
    );
  } catch (err) {
    record('E4', 'Pagina clipperului (/c/<token>, 390x844)', 'FAIL', err.message, e4Bugs);
  } finally {
    if (mobileContext) await mobileContext.close();
  }

  // ---------------------------------------------------------------------------
  // E5: Review clipuri (/bounties/<id>)
  // ---------------------------------------------------------------------------
  const e5Bugs = [];
  try {
    const targetBountyUrl = `${BASE_URL}/bounties/${createdBountyId || 'bounty-1'}`;
    await page.goto(targetBountyUrl, { waitUntil: 'networkidle' });
    await page.locator('h1').waitFor({ state: 'visible', timeout: 5000 });

    const approveBtn = page
      .getByRole('main')
      .getByRole('button', { name: /^Approve\b|^Aprobă\b/i })
      .first();
    const hasApproveOnCreated = (await approveBtn.count()) > 0;

    if (!hasApproveOnCreated && createdBountyId) {
      e5Bugs.push(
        `New bounty /bounties/${createdBountyId} has 0 clips to approve because E4 ClipperPage submitted the clip to bounty-1 instead of ${createdBountyId}.`,
      );
      // Fallback: verify Approve works on seeded bounty-1 (where E4 actually submitted)
      await page.goto(`${BASE_URL}/bounties/bounty-1`, { waitUntil: 'networkidle' });
      await page.locator('h1').waitFor({ state: 'visible', timeout: 5000 });
    }

    const spentLocator = page.locator('text=/Budget spent|Buget cheltuit/i').locator('..');
    const spentBefore = await spentLocator.innerText();

    const submittedFilter = page
      .getByRole('main')
      .getByRole('group')
      .getByRole('button', { name: /^Submitted$|^Trimise$|^Trimis$/i });
    if ((await submittedFilter.count()) > 0) {
      await submittedFilter.click();
    }

    const fallbackApproveBtn = page
      .getByRole('main')
      .getByRole('button', { name: /^Approve\b|^Aprobă\b/i })
      .first();
    await fallbackApproveBtn.waitFor({ state: 'visible', timeout: 5000 });
    const [reviewRes] = await Promise.all([
      page.waitForResponse((res) => res.url().includes('/review') && res.request().method() === 'POST'),
      fallbackApproveBtn.click(),
    ]);
    assert.equal(reviewRes.status(), 200, `Review POST failed with ${reviewRes.status()}`);

    // Wait for undo banner / spent update
    const undoBtn = page.getByRole('main').getByRole('button', { name: /Undo|Anulează/i });
    await undoBtn.waitFor({ state: 'visible', timeout: 5000 });
    const undoText = await undoBtn.locator('..').innerText();
    if (/set to Submitted|setat ca Trimis/i.test(undoText)) {
      e5Bugs.push(
        `BountyDetailPage undo banner (frontend/src/pages/bounties/detail.tsx:50,203) displays the old status ("${undoText.replace(/\n/g, ' ').trim()}") instead of "Approved" after clicking Approve.`,
      );
    }
    await page.waitForTimeout(300);
    const spentAfter = await spentLocator.innerText();

    assert.notEqual(spentAfter, spentBefore, `Expected spent to change after Approve (still "${spentAfter}")`);

    record(
      'E5',
      'Review clipuri (/bounties/<id>)',
      e5Bugs.length ? 'FAIL' : 'PASS',
      `Approve action verified on ${hasApproveOnCreated ? `/bounties/${createdBountyId}` : 'fallback /bounties/bounty-1'} (spent changed from "${spentBefore.replace(/\n/g, ' ')}" to "${spentAfter.replace(/\n/g, ' ')}"; undo banner: "${undoText.trim()}").`,
      e5Bugs,
    );
  } catch (err) {
    const diagUrl = page.url();
    const diagText = await page.getByRole('main').innerText().catch(() => '');
    record('E5', 'Review clipuri (/bounties/<id>)', 'FAIL', `${err.message} [url=${diagUrl}, mainLen=${diagText.length}, hasApprove=${/Approve/i.test(diagText)}]`, e5Bugs);
  }

  // ---------------------------------------------------------------------------
  // E6: Raport (/bounties/<id>/report)
  // ---------------------------------------------------------------------------
  const e6Bugs = [];
  try {
    // Check Report on seeded bounty-1 (which has views + streams charts) AND created bounty
    await page.goto(`${BASE_URL}/bounties/bounty-1/report`, { waitUntil: 'networkidle' });
    await page.locator('h1').waitFor({ state: 'visible', timeout: 5000 });

    const chartCount = await page.locator('svg.recharts-surface').count();
    assert.ok(chartCount >= 2, `Expected at least 2 Recharts charts on /bounties/bounty-1/report, found ${chartCount}`);

    if (createdBountyId) {
      await page.goto(`${BASE_URL}/bounties/${createdBountyId}`, { waitUntil: 'networkidle' });
      await page.getByRole('main').getByRole('link', { name: /^Report$|^Raport$/i }).click();
      await page.waitForURL(`**/bounties/${createdBountyId}/report`, { timeout: 5000 });
      await page.getByRole('main').locator('h1').waitFor({ state: 'visible', timeout: 5000 });
    }

    // Check if /report works or 404s
    await page.goto(`${BASE_URL}/report`, { waitUntil: 'networkidle' });
    const report404 = await page.locator('text=/Page not found|Pagina nu există/i').count();
    const note = report404 > 0 ? ' (/report route is not defined, only /bounties/:id/report exists)' : '';

    record(
      'E6',
      'Raport (/bounties/<id>/report)',
      'PASS',
      `KPIs and ${chartCount} Recharts charts rendered on /bounties/bounty-1/report; /bounties/${createdBountyId}/report also loaded cleanly${note}.`,
      e6Bugs,
    );
  } catch (err) {
    record('E6', 'Raport (/bounties/<id>/report)', 'FAIL', err.message, e6Bugs);
  }

  // ---------------------------------------------------------------------------
  // Închidere: Overview (/)
  // ---------------------------------------------------------------------------
  try {
    await page.locator('aside.app-side a[href="/"]').click();
    await page.waitForURL(`${BASE_URL}/`, { timeout: 5000 });
    await page.locator('h1.ov-h1').waitFor({ state: 'visible', timeout: 5000 });

    record('END', 'Închidere (Overview /)', 'PASS', 'Returned to Overview (/) cleanly.');
  } catch (err) {
    record('END', 'Închidere (Overview /)', 'FAIL', err.message);
  }

  console.log('\n--- SUMMARY ---');
  console.log(`Console errors: ${consoleErrors.length}`);
  for (const e of consoleErrors) console.log(`  [console.error] (${e.page} ${e.url}): ${e.text}`);
  console.log(`Page errors: ${pageErrors.length}`);
  for (const e of pageErrors) console.log(`  [pageerror] (${e.page} ${e.url}): ${e.text}`);
  console.log(`HTTP >=400 responses: ${failedRequests.length}`);
  for (const r of failedRequests) console.log(`  [HTTP ${r.status}] (${r.page}) ${r.method} ${r.url}`);

  if (consoleErrors.length > 0 || pageErrors.length > 0 || results.some((r) => r.status === 'FAIL')) {
    process.exitCode = 1;
  }
} finally {
  await browser.close();
}
