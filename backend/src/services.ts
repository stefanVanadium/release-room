import { effectiveCpm, liftFromStreams, payout } from '@rr/shared/calc';
import type {
  BountyDetailResponse, ClipperHomeResponse, Platform, ReleaseResponse, ReportResponse, TopClipper,
} from '@rr/shared/types';
import { and, asc, desc, eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { openDb, schema } from './db';
import { mockStats } from './mock';

const { artists, releases, hooks, bounties, clippers, submissions, viewPoints, streamPoints, releaseTasks, soundSnapshots } = schema;

const platformEnum = z.enum(['tiktok', 'instagram', 'youtube']);
export const createBountyBody = z.object({
  releaseId: z.string(), hookId: z.string(), title: z.string().min(1), brief: z.string(),
  status: z.enum(['draft', 'active', 'ended']),
  platforms: z.array(z.object({
    platform: platformEnum, ratePer1k: z.number().nonnegative(), minViews: z.number().int().nonnegative(), maxPayout: z.number().positive(),
  })).min(1),
  sponsor: z.object({
    name: z.string().trim().min(1),
    logoUrl: z.url({ protocol: /^https?$/ }).optional(),
    budgetUsd: z.number().positive(),
    requiredMention: z.string().trim().min(1),
  }).strict().optional(),
  rules: z.array(z.string()), budget: z.number().positive(), startsAt: z.string().min(1), endsAt: z.string().min(1),
});
export const reviewBody = z.object({ status: z.enum(['approved', 'rejected']) });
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

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
const notFound = (what: string) => new HttpError(404, what + ' not found');

export function createServices(db: ReturnType<typeof openDb>) {
  const publicBounty = ({ sponsor, ...bounty }: typeof bounties.$inferSelect) => ({ ...bounty, ...(sponsor ? { sponsor } : {}) });
  const getBounty = (id: string) => {
    const bounty = db.select().from(bounties).where(eq(bounties.id, id)).get();
    if (!bounty) throw notFound('bounty');
    return publicBounty(bounty);
  };
  const getClipper = (token: string) => db.select().from(clippers).where(eq(clippers.token, token)).get() ?? (() => { throw notFound('clipper'); })();

  function getRelease(): ReleaseResponse {
    const release = db.select().from(releases).get();
    if (!release) throw notFound('release');
    const artist = db.select().from(artists).where(eq(artists.id, release.artistId)).get()!;
    return { ...release, artist };
  }

  function listHooks() {
    return db.select().from(hooks).orderBy(asc(hooks.startSec)).all();
  }

  function chooseHook(id: string) {
    const hook = db.select().from(hooks).where(eq(hooks.id, id)).get();
    if (!hook) throw notFound('hook');
    db.update(hooks).set({ chosen: false }).where(eq(hooks.releaseId, hook.releaseId)).run();
    db.update(hooks).set({ chosen: true }).where(eq(hooks.id, hook.id)).run();
    return { ...hook, chosen: true };
  }

  function listBounties() {
    return db.select().from(bounties).all().map(publicBounty);
  }

  function createBounty(body: z.infer<typeof createBountyBody>) {
    if (body.sponsor && body.sponsor.budgetUsd > body.budget) throw new HttpError(400, 'sponsor budget exceeds bounty budget');
    if (!db.select().from(hooks).where(eq(hooks.id, body.hookId)).get()) throw new HttpError(400, 'unknown hookId');
    const bounty = { ...body, id: 'bounty-' + randomUUID().slice(0, 8), spent: 0 };
    db.insert(bounties).values(bounty).run();
    return bounty;
  }

  function getBountyDetail(id: string): BountyDetailResponse {
    const bounty = getBounty(id);
    const rows = db.select({ s: submissions, c: clippers }).from(submissions)
      .innerJoin(clippers, eq(submissions.clipperId, clippers.id))
      .where(eq(submissions.bountyId, bounty.id)).orderBy(asc(submissions.submittedAt)).all();
    return { ...bounty, submissions: rows.map((r) => ({ ...r.s, clipper: r.c })) };
  }

  function reviewSubmission(id: string, status: z.infer<typeof reviewBody>['status']) {
    const sub = db.select().from(submissions).where(eq(submissions.id, id)).get();
    if (!sub) throw notFound('submission');
    // payout is written ONLY on approve; reject clears it. bounty.spent is recomputed from approved payouts.
    const next = { status, payout: status === 'approved' ? sub.estimatedPayout : null };
    db.update(submissions).set(next).where(eq(submissions.id, sub.id)).run();
    // keep the views chart in step with approvals: add/remove this clip's views on the latest day
    const delta = (status === 'approved' ? sub.views : 0) - (sub.status === 'approved' ? sub.views : 0);
    if (delta !== 0) {
      const last = db.select().from(viewPoints).where(eq(viewPoints.bountyId, sub.bountyId)).orderBy(desc(viewPoints.date)).get();
      if (last) db.update(viewPoints).set({ views: last.views + delta })
        .where(and(eq(viewPoints.bountyId, sub.bountyId), eq(viewPoints.date, last.date))).run();
      // a new bounty has no series yet: start it on the submission's day
      else if (delta > 0) db.insert(viewPoints).values({ bountyId: sub.bountyId, date: sub.submittedAt.slice(0, 10), views: delta }).run();
    }
    const approved = db.select().from(submissions).where(and(eq(submissions.bountyId, sub.bountyId), eq(submissions.status, 'approved'))).all();
    const spent = Math.round(approved.reduce((a, s) => a + (s.payout ?? 0), 0) * 100) / 100;
    db.update(bounties).set({ spent }).where(eq(bounties.id, sub.bountyId)).run();
    return { ...sub, ...next };
  }

  function getReport(id: string): ReportResponse {
    const bounty = getBounty(id);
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
      ...(bounty.sponsor ? { sponsor: { clipCount: rows.length, views: approvedViews } } : {}),
    };
  }

  function getClipperHome(token: string): ClipperHomeResponse {
    const clipper = getClipper(token);
    return { clipper, bounties: db.select().from(bounties).where(eq(bounties.status, 'active')).all().map(publicBounty) };
  }

  function listClipperSubmissions(token: string) {
    const clipper = getClipper(token);
    return db.select().from(submissions).where(eq(submissions.clipperId, clipper.id)).orderBy(asc(submissions.submittedAt)).all();
  }

  function submitClip(token: string, input: unknown) {
    const clipper = getClipper(token);
    const { bountyId, url } = submissionBody.parse(input);
    const platform = platformFromUrl(url);
    if (!platform) throw new HttpError(400, 'url must be a tiktok, instagram or youtube link');
    const bounty = getBounty(bountyId);
    if (bounty.status !== 'active') throw new HttpError(400, 'bounty is not active');
    const cfg = bounty.platforms.find((p) => p.platform === platform);
    if (!cfg) throw new HttpError(400, 'bounty does not accept ' + platform);
    // retry-safe: same clip for same bounty returns the existing submission
    const existing = db.select().from(submissions).where(and(eq(submissions.bountyId, bounty.id), eq(submissions.url, url))).get();
    if (existing) return { submission: existing, created: false };
    const stats = mockStats(url);
    const sub = {
      id: 'sub-' + randomUUID().slice(0, 8), bountyId: bounty.id, clipperId: clipper.id, url, platform, ...stats,
      status: 'submitted' as const, estimatedPayout: payout(stats.views, cfg), payout: null, submittedAt: new Date().toISOString(),
    };
    db.insert(submissions).values(sub).run();
    return { submission: sub, created: true };
  }

  function listTimeline() {
    return db.select().from(releaseTasks).orderBy(asc(releaseTasks.offsetDays)).all();
  }

  function toggleTask(id: string) {
    const task = db.select().from(releaseTasks).where(eq(releaseTasks.id, id)).get();
    if (!task) throw notFound('task');
    db.update(releaseTasks).set({ done: !task.done }).where(eq(releaseTasks.id, task.id)).run();
    return { ...task, done: !task.done };
  }

  function getRadar() {
    return db.select().from(soundSnapshots).all();
  }

  return {
    getRelease, listHooks, chooseHook, listBounties, createBounty, getBountyDetail, reviewSubmission, getReport,
    getClipperHome, listClipperSubmissions, submitClip, listTimeline, toggleTask, getRadar,
  };
}

export type Services = ReturnType<typeof createServices>;
