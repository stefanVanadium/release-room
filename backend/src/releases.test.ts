import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { expect, it } from 'vitest';
process.env.DB_PATH = ':memory:';
process.env.NODE_ENV = 'test';
const { buildApp } = await import('./app');

it.runIf(Boolean(process.env.AUDIO_PYTHON))('uploads analyzed tracks with isolated data and preserves the default release', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'track-test-'));
  const path = join(dir, 'audio.wav');
  execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2', '-y', path]);
  const audio = readFileSync(path);
  const app = buildApp();
  const createdIds: string[] = [];
  try {
    const upload = (title: string, data = audio) => app.inject({ method: 'POST', url: `/api/releases?title=${title}&artist=New%20Artist&releaseDate=2026-12-13`, headers: { 'content-type': 'audio/wav' }, payload: data });
    const first = await upload('First');
    expect(first.statusCode, first.body).toBe(201);
    const second = await upload('Second');
    expect(second.statusCode, second.body).toBe(201);
    const a = first.json(); const b = second.json();
    createdIds.push(a.id, b.id);
    expect(a.id).not.toBe(b.id);
    expect(a.artist.name).toBe('New Artist');
    expect((await app.inject(a.audioUrl)).rawPayload).toEqual(audio);
    expect((await app.inject('/api/release')).json().id).toBe('release-1');
    expect((await app.inject('/api/releases')).json()).toEqual(expect.arrayContaining([a, b]));
    const hooksA = (await app.inject(`/api/releases/${a.id}/hooks`)).json();
    const hooksB = (await app.inject(`/api/releases/${b.id}/hooks`)).json();
    expect(hooksA.length).toBeGreaterThan(0);
    expect(hooksB.length).toBeGreaterThan(0);
    const rendered = await app.inject({ method: 'POST', url: `/api/hooks/${hooksA[0].id}/clips` });
    expect(rendered.statusCode, rendered.body).toBe(200);
    expect(rendered.json().clips).toHaveLength(3);
    expect(hooksA.every((hook: { releaseId: string }) => hook.releaseId === a.id)).toBe(true);
    expect(hooksB.every((hook: { releaseId: string }) => hook.releaseId === b.id)).toBe(true);
    expect((await app.inject(`/api/releases/${a.id}/bounties`)).json()).toEqual([]);
    expect((await app.inject(`/api/releases/${a.id}/timeline`)).json()).toEqual([]);
    expect((await app.inject('/api/releases/missing/hooks')).statusCode).toBe(404);
    expect((await upload('Bad', Buffer.from('not audio'))).statusCode).toBe(415);
    expect((await upload('Huge', Buffer.alloc(25 * 1024 * 1024 + 1))).statusCode).toBe(413);
    expect((await app.inject({ method: 'POST', url: '/api/releases?title=A&artist=B&releaseDate=2026-12-13&extra=x', headers: { 'content-type': 'audio/wav' }, payload: audio })).statusCode).toBe(400);
    const seed = (await app.inject('/api/bounties/bounty-1')).json();
    expect((await app.inject({ method: 'POST', url: '/api/bounties', payload: { ...seed, releaseId: a.id } })).statusCode).toBe(400);
  } finally { await app.close(); rmSync(dir, { recursive: true, force: true }); for (const id of createdIds) rmSync(new URL(`../data/uploads/${id}`, import.meta.url), { recursive: true, force: true }); }
}, 240000);
