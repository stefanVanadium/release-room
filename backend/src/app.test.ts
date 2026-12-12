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

  it('validates and reports sponsor data without changing legacy responses', async () => {
    const detail = (await app.inject('/api/bounties/bounty-1')).json();
    const approved = detail.submissions.filter((s: { status: string }) => s.status === 'approved');
    const report = (await app.inject('/api/bounties/bounty-1/report')).json();
    expect(report.sponsor).toEqual({ clipCount: approved.length, views: approved.reduce((sum: number, s: { views: number }) => sum + s.views, 0) });
    expect((await app.inject('/api/bounties/bounty-2')).json()).not.toHaveProperty('sponsor');
    expect((await app.inject('/api/bounties/bounty-2/report')).json()).not.toHaveProperty('sponsor');
    const { id, spent, submissions, ...body } = detail;
    const post = (sponsor: unknown) => app.inject({ method: 'POST', url: '/api/bounties', payload: { ...body, sponsor } });
    expect((await post({ ...body.sponsor, budgetUsd: body.budget + 1 })).statusCode).toBe(400);
    expect((await post({ ...body.sponsor, requiredMention: '' })).statusCode).toBe(400);
    expect((await post({ ...body.sponsor, logoUrl: 'invalid' })).statusCode).toBe(400);
    const created = await post(body.sponsor);
    expect(created.statusCode).toBe(201);
    expect((await app.inject(`/api/bounties/${created.json().id}`)).json().sponsor).toEqual(body.sponsor);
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
  it('scopes community messages, comments and picks to the right bounty and creator', async () => {
    const detail = (await app.inject('/api/bounties/bounty-1')).json();
    const own = detail.submissions[0];
    const other = detail.submissions.find((s: { clipperId: string }) => s.clipperId !== own.clipperId);
    const token = own.clipper.token;
    const portal = `/api/c/${token}/bounties/bounty-1`;
    const send = (url: string, payload: object) => app.inject({ method: 'POST', url, payload });
    expect((await app.inject('/api/c/invalid/bounties/bounty-1/messages')).statusCode).toBe(404);
    expect((await send('/api/c/invalid/bounties/bounty-1/messages', { body: 'Hello' })).statusCode).toBe(404);
    expect((await app.inject(`/api/c/${token}/bounties/bounty-2/community`)).statusCode).toBe(400);
    expect((await send(`${portal}/messages`, { body: '  ' })).statusCode).toBe(400);
    expect((await send(`${portal}/messages`, { body: 'x'.repeat(2001) })).statusCode).toBe(400);
    const posted = await send(`${portal}/messages`, { body: '  Hello <world>  ', authorName: 'forged' });
    expect(posted.statusCode).toBe(201);
    const message = posted.json();
    expect(message).toMatchObject({ authorRole: 'clipper', authorName: own.clipper.handle, body: 'Hello <world>', bountyId: 'bounty-1' });
    const reply = await send('/api/bounties/bounty-1/messages', { body: ' Thanks! ' });
    expect(reply.statusCode).toBe(201);
    const artist = reply.json();
    expect(artist).toMatchObject({ authorRole: 'artist', authorName: 'Mara Vane', body: 'Thanks!' });
    const thread = await app.inject(`${portal}/messages`);
    expect(thread.statusCode).toBe(200);
    expect(thread.json()).toEqual(expect.arrayContaining([message, artist]));
    expect((await app.inject('/api/bounties/bounty-1/messages')).json()).toEqual(thread.json());
    expect((await app.inject('/api/bounties/bounty-3/messages')).json()).not.toContainEqual(message);
    expect((await send(`/api/submissions/${own.id}/comments`, {})).statusCode).toBe(400);
    const comment = (await send(`/api/submissions/${own.id}/comments`, { body: ' Nice! ', reaction: 'heart' })).json();
    expect(comment).toMatchObject({ submissionId: own.id, body: 'Nice!', reaction: 'heart' });
    const ownSubs = (await app.inject(`/api/c/${token}/submissions`)).json();
    expect(ownSubs.find((s: { id: string }) => s.id === own.id).comments).toContainEqual(comment);
    expect(ownSubs.some((s: { id: string }) => s.id === other.id)).toBe(false);
    const pick = (submissionId: string) => app.inject({ method: 'PUT', url: '/api/bounties/bounty-1/clip-of-week', payload: { submissionId } });
    expect((await pick('bounty-3-sub-2')).statusCode).toBe(400);
    expect((await pick(detail.submissions.find((s: { status: string }) => s.status !== 'approved').id)).statusCode).toBe(400);
    const approved = detail.submissions.find((s: { status: string }) => s.status === 'approved');
    expect((await pick(approved.id)).statusCode).toBe(200);
    const community = (await app.inject(`${portal}/community`)).json();
    expect(community.clipOfWeek).toEqual({ id: approved.id, url: approved.url, handle: approved.clipper.handle, views: approved.views, platform: approved.platform });
    expect(community.leaderboard[0]).toHaveProperty('payout');
    expect(JSON.stringify(community)).not.toContain('token');
    expect((await app.inject('/api/bounties/bounty-1')).json().submissions.find((s: { id: string }) => s.id === own.id).comments).toContainEqual(comment);
  });
});
