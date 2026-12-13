import { describe, expect, it } from 'vitest';

process.env.DB_PATH = ':memory:';
process.env.NODE_ENV = 'test';
const { buildApp } = await import('./app');

describe('bounty sounds', () => {
  it('validates, persists and aggregates attributed approved clips', async () => {
    const app = buildApp();
    const seeded = (await app.inject('/api/bounties/bounty-1')).json();
    const token = seeded.submissions[0].clipper.token;
    const sounds = [
      { id: '__proto__', title: 'First', artist: 'Artist', previewUrl: '/storage/neon-hearts.mp3' },
      { id: 'second', title: 'Second', artist: 'Artist', previewUrl: 'https://example.com/audio.mp3' },
    ];
    const body = { releaseId: 'release-1', hookId: 'hook-1', title: 'Test', brief: '', status: 'active', platforms: seeded.platforms, rules: [], budget: 100, startsAt: '2026-01-01', endsAt: '2027-01-01' };
    const create = (value: object) => app.inject({ method: 'POST', url: '/api/bounties', payload: value });
    for (const invalid of [[sounds[0]], [sounds[0], sounds[0]], [sounds[0], { ...sounds[1], title: ' ' }], [sounds[0], { ...sounds[1], previewUrl: '//evil.example/audio' }], [sounds[0], { ...sounds[1], previewUrl: '/\\evil.example' }]]) {
      expect((await create({ ...body, sounds: invalid })).statusCode).toBe(400);
    }
    const legacy = (await create(body)).json();
    expect((await app.inject(`/api/bounties/${legacy.id}/report`)).json().stats).toBeUndefined();
    const response = await create({ ...body, sounds });
    expect(response.statusCode).toBe(201);
    const bounty = response.json();
    expect((await app.inject(`/api/bounties/${bounty.id}`)).json().sounds).toEqual(sounds);
    const post = (soundId?: string) => app.inject({ method: 'POST', url: `/api/c/${token}/submissions`, payload: { bountyId: bounty.id, url: 'https://www.tiktok.com/@test/video/123456789', soundId } });
    expect((await post('neon-original')).statusCode).toBe(400);
    const clip = (await post('__proto__')).json();
    expect(clip.soundId).toBe('__proto__');
    const stats = async (endpoint: string) => (await app.inject(`/api/bounties/${bounty.id}${endpoint}`)).json().stats.bySound;
    expect(await stats('')).toEqual({ ['__proto__']: { clips: 0, views: 0 }, second: { clips: 0, views: 0 } });
    await app.inject({ method: 'POST', url: `/api/submissions/${clip.id}/review`, payload: { status: 'approved' } });
    expect(await stats('/report')).toEqual({ ['__proto__']: { clips: 1, views: clip.views }, second: { clips: 0, views: 0 } });
    expect(await stats('')).toEqual(await stats('/report'));
    await app.inject({ method: 'POST', url: `/api/submissions/${clip.id}/review`, payload: { status: 'rejected' } });
    expect((await stats(''))['__proto__']).toEqual({ clips: 0, views: 0 });
    await app.close();
  });

  it('persists startSec and endSec on bounty sounds and rejects invalid intervals', async () => {
    const app = buildApp();
    const seeded = (await app.inject('/api/bounties/bounty-1')).json();
    const base = {
      releaseId: 'release-1',
      hookId: 'hook-1',
      title: 'Interval Test',
      brief: 'Use the hook interval.',
      status: 'active',
      platforms: seeded.platforms,
      rules: [],
      budget: 100,
      startsAt: '2026-01-01',
      endsAt: '2027-01-01',
    };
    const invalidRes = await app.inject({
      method: 'POST',
      url: '/api/bounties',
      payload: {
        ...base,
        sounds: [
          { id: 'h1', title: 'Hook 1', artist: 'Mara Vane', previewUrl: '/storage/neon-hearts.mp3', startSec: 50, endSec: 40 },
          { id: 'h2', title: 'Hook 2', artist: 'Mara Vane', previewUrl: '/storage/neon-hearts.mp3', startSec: 78, endSec: 93 },
        ],
      },
    });
    expect(invalidRes.statusCode).toBe(400);

    const timedSounds = [
      { id: 'hook-1', title: 'Neon Hearts — chorus (0:42)', artist: 'Mara Vane', previewUrl: '/storage/neon-hearts.mp3', startSec: 42, endSec: 57 },
      { id: 'hook-2', title: 'Neon Hearts — drop (1:18)', artist: 'Mara Vane', previewUrl: '/storage/neon-hearts.mp3', startSec: 78, endSec: 93 },
    ];
    const createdRes = await app.inject({
      method: 'POST',
      url: '/api/bounties',
      payload: { ...base, sounds: timedSounds },
    });
    expect(createdRes.statusCode).toBe(201);
    const created = createdRes.json();
    const fetched = (await app.inject(`/api/bounties/${created.id}`)).json();
    expect(fetched.sounds).toEqual(timedSounds);
    await app.close();
  });

  it('supports HTTP Range requests on GET /api/releases/:id/audio', async () => {
    const app = buildApp();
    const partial = await app.inject({
      method: 'GET',
      url: '/api/releases/release-1/audio',
      headers: { range: 'bytes=0-1023' },
    });
    expect(partial.statusCode).toBe(206);
    expect(partial.headers['accept-ranges']).toBe('bytes');
    expect(partial.headers['content-range']).toMatch(/^bytes 0-1023\/\d+$/);
    expect(Number(partial.headers['content-length'])).toBe(1024);
    expect(partial.rawPayload.length).toBe(1024);

    const invalid = await app.inject({
      method: 'GET',
      url: '/api/releases/release-1/audio',
      headers: { range: 'bytes=999999999-1000000000' },
    });
    expect(invalid.statusCode).toBe(416);
    expect(invalid.headers['content-range']).toMatch(/^bytes \*\/\d+$/);
    await app.close();
  });
});
