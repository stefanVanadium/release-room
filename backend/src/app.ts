import { effectiveCpm, liftFromStreams, payout } from '@rr/shared/calc';
import type {
  BountyDetailResponse, ClipperHomeResponse, Platform, ReleaseResponse, ReportResponse, TopClipper,
} from '@rr/shared/types';
import { and, asc, eq } from 'drizzle-orm';
import Fastify from 'fastify';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { openDb, schema } from './db';
import { mockStats } from './mock';
import { seedIfEmpty } from './seed';

const { artists, releases, hooks, bounties, clippers, submissions, viewPoints, streamPoints, releaseTasks, soundSnapshots } = schema;

const platformEnum = z.enum(['tiktok', 'instagram', 'youtube']);
const createBountyBody = z.object({
  releaseId: z.string(), hookId: z.string(), title: z.string().min(1), brief: z.string(),
  status: z.enum(['draft', 'active', 'ended']),
  platforms: z.array(z.object({
    platform: platformEnum, ratePer1k: z.number().nonnegative(), minViews: z.number().int().nonnegative(), maxPayout: z.number().positive(),
  })).min(1),
  rules: z.array(z.string()), budget: z.number().positive(), startsAt: z.string().min(1), endsAt: z.string().min(1),
});
const reviewBody = z.object({ status: z.enum(['approved', 'rejected']) });
const submissionBody = z.object({ bountyId: z.string(), url: z.string().url() });

/** tiktok.com / instagram.com / youtube.com|youtu.be -> platform, else null */
export function platformFromUrl(raw: string): Platform | null {
  let host: string;
  try { host = new URL(raw).hostname.toLowerCase().replace(/^(www|m|vm)\./, ''); } catch { return null; }
  if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) return 'tiktok';
  if (host === 'instagram.com') return 'instagram';
  if (host === 'youtube.com' || host === 'youtu.be') return 'youtube';
  return null;
}

class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
const notFound = (what: string) => new HttpError(404, what + ' not found');
const localDate = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };

export function buildApp() {
  const db = openDb();
  seedIfEmpty(db);
  const app = Fastify({ logger: process.env.NODE_ENV !== 'test' });

  app.setErrorHandler((err: unknown, _req, reply) => {
    if (err instanceof z.ZodError) return reply.status(400).send({ error: 'validation', issues: err.issues });
    if (err instanceof HttpError) return reply.status(err.status).send({ error: err.message });
    const e = err as { statusCode?: number; message?: string };
    return reply.status(e.statusCode ?? 500).send({ error: e.message ?? 'error' });
  });

  const getBounty = (id: string) => db.select().from(bounties).where(eq(bounties.id, id)).get() ?? (() => { throw notFound('bounty'); })();
  const getClipper = (token: string) => db.select().from(clippers).where(eq(clippers.token, token)).get() ?? (() => { throw notFound('clipper'); })();

  app.register(async (api) => {
    api.get('/release', async (): Promise<ReleaseResponse> => {
      const release = db.select().from(releases).get();
      if (!release) throw notFound('release');
      const artist = db.select().from(artists).where(eq(artists.id, release.artistId)).get()!;
      return { ...release, artist };
    });

    api.get('/hooks', async () => db.select().from(hooks).orderBy(asc(hooks.startSec)).all());

    api.post<{ Params: { id: string } }>('/hooks/:id/choose', async (req) => {
      const hook = db.select().from(hooks).where(eq(hooks.id, req.params.id)).get();
      if (!hook) throw notFound('hook');
      db.update(hooks).set({ chosen: false }).where(eq(hooks.releaseId, hook.releaseId)).run();
      db.update(hooks).set({ chosen: true }).where(eq(hooks.id, hook.id)).run();
      return { ...hook, chosen: true };
    });

    api.get('/bounties', async () => db.select().from(bounties).all());

    api.post('/bounties', async (req, reply) => {
      const body = createBountyBody.parse(req.body);
      if (!db.select().from(hooks).where(eq(hooks.id, body.hookId)).get()) throw new HttpError(400, 'unknown hookId');
      const bounty = { ...body, id: 'bounty-' + randomUUID().slice(0, 8), spent: 0 };
      db.insert(bounties).values(bounty).run();
      return reply.status(201).send(bounty);
    });

    api.get<{ Params: { id: string } }>('/bounties/:id', async (req): Promise<BountyDetailResponse> => {
      const bounty = getBounty(req.params.id);
      const rows = db.select({ s: submissions, c: clippers }).from(submissions)
        .innerJoin(clippers, eq(submissions.clipperId, clippers.id))
        .where(eq(submissions.bountyId, bounty.id)).orderBy(asc(submissions.submittedAt)).all();
      return { ...bounty, submissions: rows.map((r) => ({ ...r.s, clipper: r.c })) };
    });

    api.post<{ Params: { id: string } }>('/submissions/:id/review', async (req) => {
      const { status } = reviewBody.parse(req.body);
      const sub = db.select().from(submissions).where(eq(submissions.id, req.params.id)).get();
      if (!sub) throw notFound('submission');
      // payout is written ONLY on approve; reject clears it. bounty.spent is recomputed from approved payouts.
      const next = { status, payout: status === 'approved' ? sub.estimatedPayout : null };
      db.update(submissions).set(next).where(eq(submissions.id, sub.id)).run();
      // approved views show up in the report on the approval day (undo removes the same row)
      const dayKey = 'live-' + sub.id;
      db.delete(viewPoints).where(and(eq(viewPoints.bountyId, sub.bountyId), eq(viewPoints.dayKey, dayKey))).run();
      if (status === 'approved') {
        const today = localDate();
        const live = db.select().from(viewPoints)
          .where(and(eq(viewPoints.bountyId, sub.bountyId), eq(viewPoints.dayKey, dayKey))).get();
        if (live) {
          // approve -> reject -> approve: the row for this submission is already gone, but two
          // approvals on the same day must add up, so only this submission's own row is re-created.
          db.insert(viewPoints).values({ bountyId: sub.bountyId, date: live.date, views: sub.views, dayKey }).run();
        } else {
          db.insert(viewPoints).values({ bountyId: sub.bountyId, date: today, views: sub.views, dayKey }).run();
        }
      }
      const approved = db.select().from(submissions).where(and(eq(submissions.bountyId, sub.bountyId), eq(submissions.status, 'approved'))).all();
      const spent = Math.round(approved.reduce((a, s) => a + (s.payout ?? 0), 0) * 100) / 100;
      db.update(bounties).set({ spent }).where(eq(bounties.id, sub.bountyId)).run();
      return { ...sub, ...next };
    });

    api.get<{ Params: { id: string } }>('/bounties/:id/report', async (req): Promise<ReportResponse> => {
      const bounty = getBounty(req.params.id);
      const views = db.select().from(viewPoints).where(eq(viewPoints.bountyId, bounty.id)).orderBy(asc(viewPoints.date)).all();
      const streams = db.select().from(streamPoints).where(eq(streamPoints.releaseId, bounty.releaseId)).orderBy(asc(streamPoints.date)).all();
      const rows = db.select({ s: submissions, c: clippers }).from(submissions)
        .innerJoin(clippers, eq(submissions.clipperId, clippers.id))
        .where(and(eq(submissions.bountyId, bounty.id), eq(submissions.status, 'approved'))).all();
      const approvedViews = rows.reduce((a, r) => a + r.s.views, 0);
      const byClipper = new Map<string, TopClipper>();
      for (const { s, c } of rows) {
        const t = byClipper.get(c.id) ?? { clipper: c, views: 0, payout: 0 };
        t.views += s.views;
        t.payout += s.payout ?? 0;
        byClipper.set(c.id, t);
      }
      return {
        views, streams,
        cpm: effectiveCpm(bounty.spent, approvedViews),
        lift: liftFromStreams(streams, bounty.startsAt, bounty.endsAt),
        topClippers: [...byClipper.values()].sort((a, b) => b.views - a.views).slice(0, 5),
      };
    });

    api.get<{ Params: { token: string } }>('/c/:token', async (req): Promise<ClipperHomeResponse> => {
      const clipper = getClipper(req.params.token);
      return { clipper, bounties: db.select().from(bounties).where(eq(bounties.status, 'active')).all() };
    });

    api.get<{ Params: { token: string } }>('/c/:token/submissions', async (req) => {
      const clipper = getClipper(req.params.token);
      return db.select().from(submissions).where(eq(submissions.clipperId, clipper.id)).orderBy(asc(submissions.submittedAt)).all();
    });

    api.post<{ Params: { token: string } }>('/c/:token/submissions', async (req, reply) => {
      const clipper = getClipper(req.params.token);
      const { bountyId, url } = submissionBody.parse(req.body);
      const platform = platformFromUrl(url);
      if (!platform) throw new HttpError(400, 'url must be a tiktok, instagram or youtube link');
      const bounty = getBounty(bountyId);
      if (bounty.status !== 'active') throw new HttpError(400, 'bounty is not active');
      const cfg = bounty.platforms.find((p) => p.platform === platform);
      if (!cfg) throw new HttpError(400, 'bounty does not accept ' + platform);
      // retry-safe: same clip for same bounty returns the existing submission
      const existing = db.select().from(submissions).where(and(eq(submissions.bountyId, bounty.id), eq(submissions.url, url))).get();
      if (existing) return existing;
      const stats = mockStats(url);
      const sub = {
        id: 'sub-' + randomUUID().slice(0, 8), bountyId: bounty.id, clipperId: clipper.id, url, platform, ...stats,
        status: 'submitted' as const, estimatedPayout: payout(stats.views, cfg), payout: null, submittedAt: new Date().toISOString(),
      };
      db.insert(submissions).values(sub).run();
      return reply.status(201).send(sub);
    });

    api.get('/timeline', async () => db.select().from(releaseTasks).orderBy(asc(releaseTasks.offsetDays)).all());

    api.post<{ Params: { id: string } }>('/timeline/:id/toggle', async (req) => {
      const task = db.select().from(releaseTasks).where(eq(releaseTasks.id, req.params.id)).get();
      if (!task) throw notFound('task');
      db.update(releaseTasks).set({ done: !task.done }).where(eq(releaseTasks.id, task.id)).run();
      return { ...task, done: !task.done };
    });

    api.get('/radar', async () => db.select().from(soundSnapshots).all());
  }, { prefix: '/api' });

  return app;
}
