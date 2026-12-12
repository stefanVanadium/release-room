import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
process.env.DB_PATH = ':memory:';
process.env.NODE_ENV = 'test';
const { buildApp } = await import('../app');

it('renders three playable hook clips and assigns them to new bounties', async () => {
  const app = buildApp();
  const dir = mkdtempSync(join(tmpdir(), 'clip-test-'));
  try {
    expect((await app.inject({ method: 'POST', url: '/api/hooks/missing/clips' })).statusCode).toBe(404);
    expect((await app.inject('/api/clips/missing')).statusCode).toBe(404);
    const seededBounty = (await app.inject('/api/bounties/bounty-1')).json();
    expect(seededBounty.clipExamples).toEqual(['starter-clip-1', 'starter-clip-2', 'starter-clip-3']);
    const seededClip = await app.inject(`/api/clips/${seededBounty.clipExamples[0]}`);
    expect(seededClip.statusCode).toBe(200);
    expect(seededClip.headers['content-type']).toContain('video/mp4');
    const result = await app.inject({ method: 'POST', url: '/api/hooks/hook-1/clips' });
    expect(result.statusCode).toBe(200);
    const clips = result.json().clips;
    expect(clips).toHaveLength(3);
    expect(new Set(clips.map((clip: { style: string }) => clip.style)).size).toBe(3);
    for (const clip of clips) {
      const response = await app.inject(clip.url);
      expect(response.statusCode).toBe(200);
      expect(response.headers['content-type']).toContain('video/mp4');
      const path = join(dir, `${clip.id}.mp4`);
      writeFileSync(path, response.rawPayload);
      const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,width,height:format=duration', '-of', 'json', path], { encoding: 'utf8' }));
      expect(probe.streams).toContainEqual(expect.objectContaining({ codec_type: 'video', width: 540, height: 960 }));
      expect(probe.streams).toContainEqual(expect.objectContaining({ codec_type: 'audio' }));
      expect(Number(probe.format.duration)).toBeCloseTo(15, 0);
    }
    const bounty = (await app.inject('/api/bounties/bounty-1')).json();
    const { id, spent, submissions, clipExamples, ...body } = bounty;
    const created = await app.inject({ method: 'POST', url: '/api/bounties', payload: body });
    expect(created.statusCode).toBe(201);
    expect(created.json().clipExamples).toEqual(clips.map((clip: { id: string }) => clip.id));
    expect((await app.inject(`/api/bounties/${created.json().id}`)).json().clipExamples).toEqual(created.json().clipExamples);
  } finally { rmSync(dir, { recursive: true, force: true }); await app.close(); }
}, 180000);
