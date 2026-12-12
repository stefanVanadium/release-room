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
});
