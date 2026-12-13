import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, open, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { MAX_AUDIO_BYTES, validateAudioUpload } from './audio-upload';
import { schema, type Db } from './db';
import { HttpError, type createServices } from './services';

const exec = promisify(execFile);
const uploads = fileURLToPath(new URL('../data/uploads/', import.meta.url));
const storage = fileURLToPath(new URL('../../frontend/public/storage/', import.meta.url));
const worker = fileURLToPath(new URL('../../worker/hooks.py', import.meta.url));
const releaseQuery = z.strictObject({ title: z.string().trim().min(1).max(200), artist: z.string().trim().min(1).max(200), releaseDate: z.iso.date() });
const hookSchema = z.object({ id: z.string().min(1), releaseId: z.string(), startSec: z.number().nonnegative(), endSec: z.number().positive(), label: z.enum(['drop', 'chorus', 'pre-chorus', 'verse']), score: z.number(), scores: z.object({ hook: z.number(), energy: z.number(), lyric: z.number(), trend: z.number() }), lyricLine: z.string(), chosen: z.boolean() });
let analyzing = false;

export function resolveReleaseAudio(db: Db, release: typeof schema.releases.$inferSelect) {
  const stored = db.select().from(schema.releaseAudio).where(eq(schema.releaseAudio.releaseId, release.id)).get();
  if (stored) {
    if (!/^release-[0-9a-f-]{36}$/.test(release.id) || !['wav', 'mp3'].includes(stored.extension)) throw new HttpError(404, 'audio not found');
    return join(uploads, release.id, `audio.${stored.extension}`);
  }
  const match = /^\/storage\/([a-zA-Z0-9._-]+)$/.exec(release.audioUrl);
  if (!match || match[1] === '.' || match[1] === '..') throw new HttpError(404, 'audio not found');
  return join(storage, match[1]);
}

export function registerReleaseRoutes(api: FastifyInstance, db: Db, services: ReturnType<typeof createServices>) {
  api.addContentTypeParser(['application/octet-stream', 'audio/wav', 'audio/mpeg'], { parseAs: 'buffer', bodyLimit: MAX_AUDIO_BYTES }, (_req, body, done) => done(null, body));
  api.get('/releases', async () => services.listReleases());
  api.get<{ Params: { id: string } }>('/releases/:id', async (req) => services.getReleaseById(req.params.id));
  api.get<{ Params: { id: string } }>('/releases/:id/hooks', async (req) => { services.getReleaseById(req.params.id); return services.listHooks(req.params.id); });
  api.get<{ Params: { id: string } }>('/releases/:id/bounties', async (req) => { services.getReleaseById(req.params.id); return services.listBounties(req.params.id); });
  api.get<{ Params: { id: string } }>('/releases/:id/timeline', async (req) => { services.getReleaseById(req.params.id); return services.listTimeline(req.params.id); });
  api.get<{ Params: { id: string } }>('/releases/:id/audio', async (req, reply) => {
    const release = db.select().from(schema.releases).where(eq(schema.releases.id, req.params.id)).get();
    if (!release) throw new HttpError(404, 'release not found');
    const path = resolveReleaseAudio(db, release);
    const file = await open(path, 'r').catch(() => { throw new HttpError(404, 'audio not found'); });
    const { size } = await file.stat();
    const contentType = path.endsWith('.wav') ? 'audio/wav' : 'audio/mpeg';
    reply.header('Accept-Ranges', 'bytes');
    const range = req.headers.range;
    if (!range) {
      return reply.status(200).header('Content-Length', size).type(contentType).send(file.createReadStream());
    }
    const match = /^bytes=(\d+)-(\d*)$/.exec(range.trim());
    if (!match) {
      await file.close();
      return reply.status(416).header('Content-Range', `bytes */${size}`).send();
    }
    const start = Number(match[1]);
    const end = match[2] ? Number(match[2]) : size - 1;
    if (!Number.isInteger(start) || !Number.isInteger(end) || start >= size || end >= size || start > end) {
      await file.close();
      return reply.status(416).header('Content-Range', `bytes */${size}`).send();
    }
    return reply
      .status(206)
      .header('Content-Range', `bytes ${start}-${end}/${size}`)
      .header('Content-Length', end - start + 1)
      .type(contentType)
      .send(file.createReadStream({ start, end }));
  });
  api.post('/releases', { bodyLimit: MAX_AUDIO_BYTES }, async (req, reply) => {
    const input = releaseQuery.parse(req.query);
    if (!Buffer.isBuffer(req.body)) throw new HttpError(415, 'audio file required');
    const mime = validateAudioUpload(req.body);
    const requested = req.headers['content-type']?.split(';')[0].trim().toLowerCase();
    if (requested !== 'application/octet-stream' && requested !== mime) throw new HttpError(415, 'audio content type does not match file');
    if (analyzing) throw new HttpError(429, 'audio analysis is busy');
    analyzing = true;
    const id = `release-${randomUUID()}`;
    const artistId = `artist-${randomUUID()}`;
    const extension = mime === 'audio/wav' ? 'wav' : 'mp3';
    const dir = join(uploads, id);
    try {
      await mkdir(dir, { recursive: true });
      const path = join(dir, `audio.${extension}`);
      await writeFile(path, req.body);
      const { stdout } = await exec(process.env.AUDIO_PYTHON || 'python3', [worker, path, '--release-id', id], { timeout: 180000, maxBuffer: 1024 * 1024 }).catch(() => { throw new HttpError(422, 'audio analysis failed'); });
      const analyzed = z.array(hookSchema).min(1).max(4).parse(JSON.parse(stdout));
      if (analyzed.some((hook) => hook.releaseId !== id || hook.endSec <= hook.startSec)) throw new Error('invalid analysis result');
      const artist = { id: artistId, name: input.artist, imageUrl: '/storage/photos/artist-mara-vane.webp' };
      const release = { id, artistId, title: input.title, releaseDate: input.releaseDate, coverUrl: '/storage/photos/cover-neon-hearts.webp', audioUrl: `/api/releases/${id}/audio`, lyrics: '' };
      db.transaction((tx) => {
        tx.insert(schema.artists).values(artist).run();
        tx.insert(schema.releases).values(release).run();
        tx.insert(schema.releaseAudio).values({ releaseId: id, extension }).run();
        for (const hook of analyzed) tx.insert(schema.hooks).values(hook).run();
      });
      return reply.status(201).send({ ...release, artist });
    } catch (error) {
      await rm(dir, { recursive: true, force: true });
      throw error;
    } finally { analyzing = false; }
  });
}
