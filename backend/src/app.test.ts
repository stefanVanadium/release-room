import { describe, expect, it } from 'vitest';

process.env.DB_PATH = ':memory:';
process.env.NODE_ENV = 'test';
const { buildApp } = await import('./app');

describe('api', () => {
  const app = buildApp();

  it('serves the seeded release and report', async () => {
    const rel = (await app.inject('/api/release')).json();
    expect(rel.title).toBe('Neon Hearts');
    const report = (await app.inject('/api/bounties/bounty-1/report')).json();
    expect(report.lift).toBeGreaterThan(0.2);
    expect(report.views).toHaveLength(14);
    expect(report.streams).toHaveLength(42);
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
});
