import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, copyFile, mkdtemp, open, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { DB_PATH, schema, type Db } from '../db';
import { HttpError } from '../services';

const exec = promisify(execFile);
const storage = fileURLToPath(new URL('../../../frontend/public/storage/', import.meta.url));
const clipsDir = DB_PATH === ':memory:' ? join(tmpdir(), `release-room-clips-${process.pid}`) : fileURLToPath(new URL('../../data/clips/', import.meta.url));
const styles = ['pulse', 'spotlight', 'minimal'] as const;
let busy = false;

// Only known public storage filenames are resolved; URLs and paths supplied by callers never reach FFmpeg.
function asset(url: string) {
  const match = /^\/storage\/([a-zA-Z0-9._-]+)$/.exec(url);
  if (!match || match[1] === '.' || match[1] === '..') throw new HttpError(400, 'release asset unavailable');
  return join(storage, match[1]);
}

export function registerClipRoutes(api: FastifyInstance, db: Db) {
  api.post<{ Params: { hookId: string } }>('/hooks/:hookId/clips', async (req) => {
    z.strictObject({}).optional().parse(req.body);
    const hook = db.select().from(schema.hooks).where(eq(schema.hooks.id, req.params.hookId)).get();
    if (!hook) throw new HttpError(404, 'hook not found');
    const release = db.select().from(schema.releases).where(eq(schema.releases.id, hook.releaseId)).get();
    if (!release) throw new HttpError(404, 'release not found');
    const audio = asset(release.audioUrl);
    const cover = asset(release.coverUrl);
    if (busy) throw new HttpError(429, 'clip generation is busy');
    busy = true;
    let work: string | undefined;
    const published: string[] = [];
    try {
      await mkdir(clipsDir, { recursive: true });
      work = await mkdtemp(join(tmpdir(), 'release-room-render-'));
      const lyric = join(work, 'lyric.txt');
      await writeFile(lyric, hook.lyricLine);
      const generated: { id: string; hookId: string; style: string; output: string }[] = [];
      for (const [index, style] of styles.entries()) {
        const id = randomUUID();
        const output = join(work, `${id}.mp4`);
        const size = [42, 48, 36][index];
        const color = ['white', 'yellow', 'white'][index];
        const y = ['h*0.72+8*sin(t*3)', 'h*0.7+6*sin(t*2)', 'h*0.78+4*sin(t*1.5)'][index];
        const filter = `scale=540:960:force_original_aspect_ratio=increase,crop=540:960,drawbox=x=0:y=600:w=iw:h=220:color=black@0.55:t=fill,drawtext=textfile=${lyric}:expansion=none:fontcolor=${color}:fontsize=${size}:x=(w-text_w)/2:y=${y}:shadowcolor=black:shadowx=2:shadowy=2`;
        await exec('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-loop', '1', '-framerate', '24', '-i', cover, '-ss', String(hook.startSec), '-i', audio, '-t', '15', '-vf', filter, '-af', 'apad', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-movflags', '+faststart', '-y', output], { timeout: 120000, maxBuffer: 1024 * 1024 });
        generated.push({ id, hookId: hook.id, style, output });
      }
      for (const clip of generated) {
        const target = join(clipsDir, `${clip.id}.mp4`);
        published.push(target);
        await copyFile(clip.output, target);
      }
      db.transaction((tx) => {
        for (const { id, hookId, style } of generated) tx.insert(schema.generatedClips).values({ id, hookId, style }).run();
      });
      return { clips: generated.map(({ id, style }) => ({ id, style, url: `/api/clips/${id}`, durationSec: 15 })) };
    } catch (error) {
      await Promise.all(published.map((path) => rm(path, { force: true })));
      throw error;
    } finally {
      try {
        if (work) await rm(work, { recursive: true, force: true });
      } finally {
        busy = false;
      }
    }
  });
  api.get<{ Params: { id: string } }>('/clips/:id', async (req, reply) => {
    const clip = db.select().from(schema.generatedClips).where(eq(schema.generatedClips.id, req.params.id)).get();
    if (!clip) throw new HttpError(404, 'clip not found');
    const path = join(clipsDir, `${clip.id}.mp4`);
    // Open before sending headers so missing files produce a normal error response.
    const file = await open(path, 'r').catch(() => { throw new HttpError(404, 'clip not found'); });
    return reply.type('video/mp4').send(file.createReadStream());
  });
}
