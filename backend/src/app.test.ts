import { describe, expect, it } from 'vitest';

process.env.DB_PATH = ':memory:';
process.env.NODE_ENV = 'test';
const { buildApp } = await import('./app');

describe('api', () => {
  const app = buildApp();

  it.each([
    ['GET', '/api/bounties/%20'],
    ['GET', '/api/bounties/%20/report'],
    ['GET', '/api/c/%20'],
    ['GET', '/api/c/%20/submissions'],
    ['POST', '/api/c/%20/submissions'],
    ['POST', '/api/hooks/%20/choose'],
    ['POST', '/api/submissions/%20/review'],
    ['POST', '/api/timeline/%20/toggle'],
    ['GET', '/api/release?unexpected=1'],
    ['HEAD', '/api/release?unexpected=1'],
    ['POST', '/api/hooks/hook-1/choose?unexpected=1'],
    ['POST', '/api/ai/chat?unexpected=1'],
  ] as const)('rejects invalid parameters or query: %s %s', async (method, url) => {
    const response = await app.inject({ method, url });
    expect(response.statusCode).toBe(400);
  });

  it.each(['/api/hooks/hook-1/choose', '/api/timeline/task-1/toggle'])('rejects unexpected bodies on %s', async (url) => {
    for (const payload of [{ extra: true }, [], null, 'unexpected']) {
      const response = await app.inject({ method: 'POST', url, payload: JSON.stringify(payload), headers: { 'content-type': 'application/json' } });
      expect(response.statusCode).toBe(400);
    }
  });

  it('accepts empty bodies and preserves unknown-route and unknown-id responses', async () => {
    for (const payload of [undefined, {}]) {
      for (const url of ['/api/hooks/unknown-id/choose', '/api/timeline/unknown-id/toggle']) {
        expect((await app.inject({ method: 'POST', url, payload })).statusCode).toBe(404);
      }
    }
    expect((await app.inject('/api/bounties/unknown-id')).statusCode).toBe(404);
    expect((await app.inject('/api/c/opaque-token_123')).statusCode).toBe(404);
    expect((await app.inject('/api/unknown?unexpected=1')).statusCode).toBe(404);
    expect((await app.inject({ method: 'HEAD', url: '/api/release' })).statusCode).toBe(200);
  });

  it('serves the seeded release and report', async () => {
    const rel = (await app.inject('/api/release')).json();
    expect(rel.title).toBe('Neon Hearts');
    const report = (await app.inject('/api/bounties/bounty-1/report')).json();
    expect(report.lift).toBeGreaterThan(0.2);
    expect(report.views).toHaveLength(64);
    expect(report.streams).toHaveLength(64);
  });

  it('submission is deterministic, deduped and review writes payout', async () => {
    const home = (await app.inject('/api/bounties/bounty-1')).json();
    const token = home.submissions[0].clipper.token as string;
    const url = 'https://www.tiktok.com/@someone/video/123456';
    const post = () => app.inject({ method: 'POST', url: `/api/c/${token}/submissions`, payload: { bountyId: 'bounty-1', url } });
    const a = (await post()).json();
    const b = (await post()).json();
    expect(b.id).toBe(a.id);
    expect(a.payout).toBeNull();
    const bad = await app.inject({ method: 'POST', url: `/api/c/${token}/submissions`, payload: { bountyId: 'bounty-1', url: 'https://example.com/x' } });
    expect(bad.statusCode).toBe(400);
    const rev = (await app.inject({ method: 'POST', url: `/api/submissions/${a.id}/review`, payload: { status: 'approved' } })).json();
    expect(rev.payout).toBe(a.estimatedPayout);
  });

  it('views series equals approved views and moves by exactly one clip on approve/reject', async () => {
    const detail = (await app.inject('/api/bounties/bounty-1')).json();
    const approvedViews = detail.submissions.filter((s: { status: string }) => s.status === 'approved')
      .reduce((a: number, s: { views: number }) => a + s.views, 0);
    const series = async () =>
      (await app.inject('/api/bounties/bounty-1/report')).json().views.reduce((a: number, p: { views: number }) => a + p.views, 0);
    expect(await series()).toBe(approvedViews);

    // pick a submission that is not approved yet, so approving it has to add its views once
    const pending = detail.submissions.find((s: { status: string }) => s.status !== 'approved');
    const approve = await app.inject({ method: 'POST', url: `/api/submissions/${pending.id}/review`, payload: { status: 'approved' } });
    expect(approve.statusCode).toBe(200);
    expect(await series()).toBe(approvedViews + pending.views);

    await app.inject({ method: 'POST', url: `/api/submissions/${pending.id}/review`, payload: { status: 'rejected' } });
    expect(await series()).toBe(approvedViews);
  });
});
