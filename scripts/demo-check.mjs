import assert from 'node:assert/strict';

// Always use a disposable database, even when the caller has configured a live one.
process.env.DB_PATH = ':memory:';
process.env.NODE_ENV = 'test';

let app;
let step = 'initialize';
try {
  const { buildApp } = await import('../backend/src/app.ts');
  app = buildApp();
  const request = async (method, url, payload, expected = 200) => {
    const response = await app.inject({ method, url, payload });
    assert.equal(response.statusCode, expected, `${method} ${url}: ${response.body}`);
    return response.json();
  };
  const done = (message) => console.log(`OK ${step}: ${message}`);

  step = 'release and hooks';
  const release = await request('GET', '/api/release');
  const hooks = await request('GET', '/api/hooks');
  assert.ok(release.id, 'release has no ID');
  const hook = hooks.find((item) => item.releaseId === release.id && !item.chosen);
  assert.ok(hook, 'no unchosen hook belongs to the release');
  done('loaded seeded release and available hook');

  step = 'choose hook';
  await request('POST', `/api/hooks/${hook.id}/choose`);
  const chosen = (await request('GET', '/api/hooks')).filter((item) => item.releaseId === release.id && item.chosen);
  assert.equal(chosen.length, 1, 'release must have exactly one chosen hook');
  assert.equal(chosen[0].id, hook.id, 'chosen hook does not match');
  done('chosen hook persisted');

  step = 'find clipper';
  const bounties = await request('GET', '/api/bounties');
  const seeded = bounties.find((item) => item.status === 'active');
  assert.ok(seeded, 'no seeded active bounty');
  const detail = await request('GET', `/api/bounties/${seeded.id}`);
  const clipper = detail.submissions[0]?.clipper;
  assert.ok(clipper?.id && clipper.token, 'seeded bounty has no clipper token');
  done('found seeded active bounty and clipper');

  step = 'create bounty';
  const now = Date.now();
  const bounty = await request('POST', '/api/bounties', {
    releaseId: release.id, hookId: hook.id, title: 'Demo check', brief: 'Demo check bounty',
    status: 'active', platforms: [{ platform: 'tiktok', ratePer1k: 2, minViews: 0, maxPayout: 150 }],
    rules: [], budget: 1000, startsAt: new Date(now - 86400000).toISOString(), endsAt: new Date(now + 86400000).toISOString(),
  }, 201);
  assert.ok(bounty.id, 'created bounty has no ID');
  assert.equal(bounty.releaseId, release.id);
  assert.equal(bounty.hookId, hook.id);
  done('created active bounty for selected hook');

  step = 'submit clip';
  const submission = await request('POST', `/api/c/${clipper.token}/submissions`, {
    bountyId: bounty.id, url: 'https://www.tiktok.com/@someone/video/123456',
  }, 201);
  assert.equal(submission.status, 'submitted');
  assert.equal(submission.payout, null);
  assert.ok(submission.views > 0, 'submission has no views');
  assert.equal(submission.estimatedPayout, Math.min(submission.views / 1000 * 2, 150));
  done('clip is pending with estimated payout');

  step = 'approve and report';
  const before = await request('GET', `/api/bounties/${bounty.id}/report`);
  const approved = await request('POST', `/api/submissions/${submission.id}/review`, { status: 'approved' });
  assert.equal(approved.status, 'approved');
  assert.equal(approved.payout, submission.estimatedPayout);
  const after = await request('GET', `/api/bounties/${bounty.id}/report`);
  const views = (report) => report.views.reduce((sum, point) => sum + point.views, 0);
  assert.equal(views(after) - views(before), submission.views, 'report views did not increase by approved views');
  const spent = Math.round(approved.payout * 100) / 100;
  assert.equal(after.cpm, 1000 * spent / submission.views, 'report CPM does not match spent and approved views');
  const top = after.topClippers.find((item) => item.clipper.id === clipper.id);
  assert.ok(top, 'approved clipper missing from report');
  assert.equal(top.views, submission.views);
  assert.equal(top.payout, approved.payout);
  const releaseAfter = await request('GET', '/api/release');
  assert.deepEqual(releaseAfter, release, 'release metadata changed during demo');
  done('approval, report and release identity verified');
} catch (error) {
  console.error(`FAIL ${step}: ${error.message}`);
  process.exitCode = 1;
} finally {
  if (app) await app.close();
}
