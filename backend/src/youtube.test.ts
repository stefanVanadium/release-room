import { describe, expect, it } from 'vitest';

process.env.DB_PATH = ':memory:';
process.env.NODE_ENV = 'test';
const { buildApp } = await import('./app');

describe('bounty youtubeUrl', () => {
  it('accepts valid YouTube links, persists them, and rejects non-YouTube or invalid links', async () => {
    const app = buildApp();
    const seeded = (await app.inject('/api/bounties/bounty-1')).json();
    const base = {
      releaseId: 'release-1',
      hookId: 'hook-1',
      title: 'YouTube link test',
      brief: 'Testing official YouTube track link.',
      status: 'active',
      platforms: seeded.platforms,
      rules: [],
      budget: 100,
      startsAt: '2026-01-01',
      endsAt: '2027-01-01',
    };
    const create = (payload: object) => app.inject({ method: 'POST', url: '/api/bounties', payload });

    // Valid YouTube links -> 201 and returned by GET /api/bounties/:id
    for (const youtubeUrl of [
      'https://youtu.be/dQw4w9WgXcQ',
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    ]) {
      const res = await create({ ...base, youtubeUrl });
      expect(res.statusCode).toBe(201);
      const created = res.json();
      expect(created.youtubeUrl).toBe(youtubeUrl);
      const detail = (await app.inject(`/api/bounties/${created.id}`)).json();
      expect(detail.youtubeUrl).toBe(youtubeUrl);
    }

    // Omitted youtubeUrl -> 201 and omitted from GET /api/bounties/:id
    const withoutRes = await create(base);
    expect(withoutRes.statusCode).toBe(201);
    const withoutDetail = (await app.inject(`/api/bounties/${withoutRes.json().id}`)).json();
    expect(withoutDetail.youtubeUrl).toBeUndefined();

    // Non-YouTube or invalid links -> 400
    for (const invalid of [
      'https://vimeo.com/123',
      'javascript:alert(1)',
      'https://notyoutube.com/watch?v=1',
      'not-a-url',
    ]) {
      expect((await create({ ...base, youtubeUrl: invalid })).statusCode).toBe(400);
    }

    await app.close();
  });
});
