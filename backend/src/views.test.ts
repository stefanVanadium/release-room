import { describe, expect, it } from 'vitest';

process.env.DB_PATH = ':memory:';
process.env.NODE_ENV = 'test';
const { buildApp } = await import('./app');

type Sub = { id: string; status: string; views: number };

const sumViews = (rows: { views: number }[]) => rows.reduce((a, r) => a + r.views, 0);

describe('views series reflects approved submissions', () => {
  const app = buildApp();

  const detail = async () => (await app.inject('/api/bounties/bounty-1')).json() as { submissions: Sub[] };
  const seriesTotal = async () =>
    sumViews((await app.inject('/api/bounties/bounty-1/report')).json().views);
  const review = (id: string, status: 'approved' | 'rejected') =>
    app.inject({ method: 'POST', url: `/api/submissions/${id}/review`, payload: { status } });

  it('seeds only approved views, then approve/reject move the series by exactly one clip', async () => {
    const subs = (await detail()).submissions;
    expect(await seriesTotal()).toBe(sumViews(subs.filter((s) => s.status === 'approved')));

    const next = subs.find((s) => s.status === 'submitted')!;
    await review(next.id, 'approved');
    expect(await seriesTotal()).toBe(sumViews(subs.filter((s) => s.status === 'approved')) + next.views);

    const prev = subs.find((s) => s.status === 'approved')!;
    await review(prev.id, 'rejected');
    expect(await seriesTotal()).toBe(
      sumViews(subs.filter((s) => s.status === 'approved')) + next.views - prev.views,
    );
  });
});
