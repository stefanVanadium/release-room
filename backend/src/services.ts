import { effectiveCpm, liftFromStreams, payout } from '@rr/shared/calc';
import type {
  BountyDetailResponse, CityInsight, ClipperHomeResponse, Platform, ReleaseResponse, ReportResponse, TopClipper,
} from '@rr/shared/types';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { openDb, schema } from './db';
import { mockStats } from './mock';

const { artists, releases, hooks, bounties, clippers, submissions, viewPoints, streamPoints, releaseTasks, soundSnapshots, bountyMessages, submissionComments, clipOfWeek } = schema;

const safePreviewUrl = (value: string) => {
  if (value.startsWith('/') && !value.startsWith('//') && !/[\\\x00-\x20\x7f]/.test(value)) return true;
  try { return ['http:', 'https:'].includes(new URL(value).protocol); } catch { return false; }
};
const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be']);
const isYoutubeUrl = (value: string) => {
  try {
    const parsed = new URL(value);
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:') && YOUTUBE_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
};
const sound = z.object({
  id: z.string().trim().min(1),
  title: z.string().trim().min(1),
  artist: z.string().trim().min(1),
  previewUrl: z.string().refine(safePreviewUrl),
  startSec: z.number().finite().min(0).optional(),
  endSec: z.number().finite().positive().optional(),
}).refine((item) => item.startSec === undefined || item.endSec === undefined || item.endSec > item.startSec);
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
  sounds: z.array(sound).min(2).max(3).refine((sounds) => new Set(sounds.map((item) => item.id)).size === sounds.length).optional(),
  youtubeUrl: z.string().trim().refine((value) => value === '' || isYoutubeUrl(value), 'invalid youtube url').transform((value) => value || undefined).optional(),
  rules: z.array(z.string()), budget: z.number().positive(), startsAt: z.string().min(1), endsAt: z.string().min(1),
});
export const reviewBody = z.object({ status: z.enum(['approved', 'rejected']) });
export const messageBody = z.object({ body: z.string().trim().min(1).max(2000) });
export const commentBody = z.object({ body: z.string().trim().min(1).max(2000).optional(), reaction: z.literal('heart').optional() }).refine((value) => value.body !== undefined || value.reaction !== undefined);
export const pickBody = z.object({ submissionId: z.string().min(1) });
const submissionBody = z.object({ bountyId: z.string(), url: z.string().url(), soundId: z.string().trim().min(1).optional() });

/** Mock city insights for the Radar "Where it's hot" card (#34). Static demo data, no schema. */
const CITY_INSIGHTS: CityInsight[] = [
  { cityKey: 'radar.city.bucharest', countryKey: 'radar.country.romania', streams: 142800, growth7d: 44, ugcClips: 38, localCreators: 19, hasScheduledShow: false },
  { cityKey: 'radar.city.berlin', countryKey: 'radar.country.germany', streams: 118400, growth7d: 36, ugcClips: 29, localCreators: 9, hasScheduledShow: true },
  { cityKey: 'radar.city.london', countryKey: 'radar.country.uk', streams: 98200, growth7d: 22, ugcClips: 31, localCreators: 16, hasScheduledShow: false },
  { cityKey: 'radar.city.clujNapoca', countryKey: 'radar.country.romania', streams: 74600, growth7d: 52, ugcClips: 18, localCreators: 14, hasScheduledShow: true },
  { cityKey: 'radar.city.warsaw', countryKey: 'radar.country.poland', streams: 61900, growth7d: 33, ugcClips: 19, localCreators: 8, hasScheduledShow: false },
];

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
const demoClipperToken = /^clip[0-9a-f]{8}$/;
const notFound = (what: string) => new HttpError(404, what + ' not found');

export function createServices(db: ReturnType<typeof openDb>) {
  const publicBounty = ({ sponsor, sounds, youtubeUrl, ...bounty }: typeof bounties.$inferSelect) => ({
    ...bounty, ...(sponsor ? { sponsor } : {}), ...(sounds ? { sounds } : {}), ...(youtubeUrl ? { youtubeUrl } : {}), clipExamples: examples(bounty.id),
  });
  const getBounty = (id: string) => {
    const bounty = db.select().from(bounties).where(eq(bounties.id, id)).get();
    if (!bounty) throw notFound('bounty');
    return publicBounty(bounty);
  };
  const getClipper = (token: string) => {
    const clipper = db.select().from(clippers).where(eq(clippers.token, token)).get();
    const strong = /^[A-Za-z0-9_-]{43}$/.test(token);
    const expiresAt = clipper?.tokenExpiresAt ? Date.parse(clipper.tokenExpiresAt) : NaN;
    if (!clipper || clipper.tokenRevokedAt || (strong && (!Number.isFinite(expiresAt) || expiresAt <= Date.now())) || (!strong && (process.env.NODE_ENV === 'production' || !demoClipperToken.test(token)))) throw notFound('clipper');
    return clipper;
  };
  const publicClipper = ({ tokenExpiresAt: _expires, tokenRevokedAt: _revoked, token, ...clipper }: typeof clippers.$inferSelect) => ({
    ...clipper, ...(process.env.NODE_ENV !== 'production' && !_revoked && demoClipperToken.test(token) ? { token } : {}),
  });

  function getReleaseById(id: string): ReleaseResponse {
    const release = db.select().from(releases).where(eq(releases.id, id)).get();
    if (!release) throw notFound('release');
    const artist = db.select().from(artists).where(eq(artists.id, release.artistId)).get()!;
    return { ...release, artist };
  }
  function getRelease(): ReleaseResponse {
    const release = db.select({ id: releases.id }).from(releases).orderBy(sql`rowid`).get();
    if (!release) throw notFound('release');
    return getReleaseById(release.id);
  }
  function listReleases(): ReleaseResponse[] { return db.select().from(releases).all().map((release) => getReleaseById(release.id)); }

  function listHooks(releaseId?: string) {
    return db.select().from(hooks).where(releaseId === undefined ? undefined : eq(hooks.releaseId, releaseId)).orderBy(asc(hooks.startSec)).all();
  }

  function chooseHook(id: string) {
    const hook = db.select().from(hooks).where(eq(hooks.id, id)).get();
    if (!hook) throw notFound('hook');
    db.update(hooks).set({ chosen: false }).where(eq(hooks.releaseId, hook.releaseId)).run();
    db.update(hooks).set({ chosen: true }).where(eq(hooks.id, hook.id)).run();
    return { ...hook, chosen: true };
  }

  function examples(id: string) {
    return db.select().from(schema.bountyClipExamples).where(eq(schema.bountyClipExamples.bountyId, id)).orderBy(sql`rowid`).all().map((row) => row.clipId);
  }
  function listBounties(releaseId?: string) {
    return db.select().from(bounties).where(releaseId === undefined ? undefined : eq(bounties.releaseId, releaseId)).all().map(publicBounty);
  }

  function createBounty(body: z.infer<typeof createBountyBody>) {
    if (body.sponsor && body.sponsor.budgetUsd > body.budget) throw new HttpError(400, 'sponsor budget exceeds bounty budget');
    const hook = db.select().from(hooks).where(eq(hooks.id, body.hookId)).get();
    if (!hook || hook.releaseId !== body.releaseId) throw new HttpError(400, 'unknown hookId for release');
    const { youtubeUrl, ...rest } = body;
    const bounty = { ...rest, ...(youtubeUrl ? { youtubeUrl } : {}), id: 'bounty-' + randomUUID().slice(0, 8), spent: 0 };
    const clipExamples = db.select().from(schema.generatedClips).where(eq(schema.generatedClips.hookId, body.hookId)).orderBy(sql`rowid DESC`).limit(3).all().reverse().map((clip) => clip.id);
    db.transaction((tx) => {
      tx.insert(bounties).values(bounty).run();
      for (const clipId of clipExamples) tx.insert(schema.bountyClipExamples).values({ bountyId: bounty.id, clipId }).run();
    });
    return { ...bounty, clipExamples };
  }

  function commentsFor(id: string) {
    return db.select().from(submissionComments).where(eq(submissionComments.submissionId, id)).orderBy(asc(submissionComments.createdAt)).all()
      .map(({ body, reaction, ...comment }) => ({ ...comment, ...(body !== null ? { body } : {}), ...(reaction !== null ? { reaction } : {}) }));
  }

  function soundStats(sounds: BountyDetailResponse['sounds'], rows: { soundId: string | null; status: string; views: number }[]) {
    if (!sounds) return {};
    const bySound: Record<string, { clips: number; views: number }> = Object.create(null);
    for (const sound of sounds) bySound[sound.id] = { clips: 0, views: 0 };
    for (const row of rows) {
      if (row.status === 'approved' && row.soundId !== null && Object.hasOwn(bySound, row.soundId)) {
        bySound[row.soundId].clips++;
        bySound[row.soundId].views += row.views;
      }
    }
    return { stats: { bySound } };
  }

  function getBountyDetail(id: string): BountyDetailResponse {
    const bounty = getBounty(id);
    const rows = db.select({ s: submissions, c: clippers }).from(submissions)
      .innerJoin(clippers, eq(submissions.clipperId, clippers.id))
      .where(eq(submissions.bountyId, bounty.id)).orderBy(asc(submissions.submittedAt)).all();
    const demoToken = process.env.NODE_ENV !== 'production'
      ? db.select().from(clippers).all().find((c) => !c.tokenRevokedAt && demoClipperToken.test(c.token))?.token
      : undefined;
    return { ...bounty, ...(demoToken ? { demoClipperToken: demoToken } : {}), ...soundStats(bounty.sounds, rows.map((r) => r.s)), submissions: rows.map((r) => ({ ...r.s, clipper: publicClipper(r.c), comments: commentsFor(r.s.id) })) };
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
      const t = byClipper.get(c.id) ?? { clipper: publicClipper(c), views: 0, payout: 0 };
      t.views += s.views;
      t.payout += s.payout ?? 0;
      byClipper.set(c.id, t);
    }
    return {
      views, streams,
      ...soundStats(bounty.sounds, rows.map((r) => r.s)),
      cpm: effectiveCpm(bounty.spent, approvedViews),
      lift: liftFromStreams(streams, bounty.startsAt, bounty.endsAt),
      topClippers: [...byClipper.values()].sort((a, b) => b.views - a.views).slice(0, 5),
      ...(bounty.sponsor ? { sponsor: { clipCount: rows.length, views: approvedViews } } : {}),
    };
  }

  function getClipperHome(token: string): ClipperHomeResponse {
    const clipper = getClipper(token);
    return {
      clipper: publicClipper(clipper),
      bounties: db.select().from(bounties).where(eq(bounties.status, 'active')).orderBy(sql`rowid DESC`).all().map(publicBounty),
    };
  }

  function listClipperSubmissions(token: string) {
    const clipper = getClipper(token);
    return db.select().from(submissions).where(eq(submissions.clipperId, clipper.id)).orderBy(asc(submissions.submittedAt)).all().map((sub) => ({ ...sub, comments: commentsFor(sub.id) }));
  }

  function portalBounty(token: string, bountyId: string) {
    const clipper = getClipper(token);
    const bounty = getBounty(bountyId);
    if (bounty.status !== 'active') throw new HttpError(400, 'bounty is not active');
    return { clipper, bounty };
  }

  function listBountyMessages(bountyId: string, token?: string) {
    if (token !== undefined) portalBounty(token, bountyId); else getBounty(bountyId);
    return db.select().from(bountyMessages).where(eq(bountyMessages.bountyId, bountyId)).orderBy(asc(bountyMessages.createdAt), asc(bountyMessages.id)).all();
  }

  function postBountyMessage(bountyId: string, input: unknown, token?: string) {
    const { body } = messageBody.parse(input);
    const portal = token === undefined ? undefined : portalBounty(token, bountyId);
    const bounty = portal?.bounty ?? getBounty(bountyId);
    const clipper = portal?.clipper;
    const release = db.select().from(releases).where(eq(releases.id, bounty.releaseId)).get()!;
    const artist = db.select().from(artists).where(eq(artists.id, release.artistId)).get()!;
    const message = { id: randomUUID(), bountyId, authorRole: clipper ? 'clipper' as const : 'artist' as const, authorName: clipper?.handle ?? artist.name, body, createdAt: new Date().toISOString() };
    db.insert(bountyMessages).values(message).run();
    return message;
  }

  function postSubmissionComment(id: string, input: unknown) {
    const sub = db.select().from(submissions).where(eq(submissions.id, id)).get();
    if (!sub) throw notFound('submission');
    const data = commentBody.parse(input);
    const comment = { id: randomUUID(), submissionId: id, ...data, createdAt: new Date().toISOString() };
    db.insert(submissionComments).values(comment).run();
    return comment;
  }

  function pickClip(bountyId: string, input: unknown) {
    getBounty(bountyId);
    const { submissionId } = pickBody.parse(input);
    const sub = db.select().from(submissions).where(eq(submissions.id, submissionId)).get();
    if (!sub || sub.bountyId !== bountyId || sub.status !== 'approved') throw new HttpError(400, 'submission must be approved and belong to bounty');
    db.insert(clipOfWeek).values({ bountyId, submissionId }).onConflictDoUpdate({ target: clipOfWeek.bountyId, set: { submissionId } }).run();
    return { submissionId };
  }

  function getCommunity(token: string, bountyId: string) {
    portalBounty(token, bountyId);
    const leaderboard = getReport(bountyId).topClippers.map(({ clipper, views, payout }) => ({ handle: clipper.handle, views, payout }));
    const pick = db.select().from(clipOfWeek).where(eq(clipOfWeek.bountyId, bountyId)).get();
    const row = pick && db.select({ sub: submissions, clipper: clippers }).from(submissions).innerJoin(clippers, eq(submissions.clipperId, clippers.id)).where(and(eq(submissions.id, pick.submissionId), eq(submissions.bountyId, bountyId), eq(submissions.status, 'approved'))).get();
    return { leaderboard, clipOfWeek: row ? { id: row.sub.id, url: row.sub.url, handle: row.clipper.handle, views: row.sub.views, platform: row.sub.platform } : null };
  }

  function submitClip(token: string, input: unknown) {
    const clipper = getClipper(token);
    const { bountyId, url, soundId } = submissionBody.parse(input);
    const platform = platformFromUrl(url);
    if (!platform) throw new HttpError(400, 'url must be a tiktok, instagram or youtube link');
    const bounty = getBounty(bountyId);
    if (bounty.status !== 'active') throw new HttpError(400, 'bounty is not active');
    if (soundId !== undefined && !bounty.sounds?.some((sound) => sound.id === soundId)) throw new HttpError(400, 'unknown soundId for bounty');
    const cfg = bounty.platforms.find((p) => p.platform === platform);
    if (!cfg) throw new HttpError(400, 'bounty does not accept ' + platform);
    // retry-safe: same clip for same bounty returns the existing submission
    const existing = db.select().from(submissions).where(and(eq(submissions.bountyId, bounty.id), eq(submissions.url, url))).get();
    if (existing) return { submission: existing, created: false };
    const stats = mockStats(url);
    const sub = {
      id: 'sub-' + randomUUID().slice(0, 8), bountyId: bounty.id, clipperId: clipper.id, url, platform, soundId, ...stats,
      status: 'submitted' as const, estimatedPayout: payout(stats.views, cfg), payout: null, submittedAt: new Date().toISOString(),
    };
    db.insert(submissions).values(sub).run();
    return { submission: sub, created: true };
  }

  function listTimeline(releaseId?: string) {
    return db.select().from(releaseTasks).where(releaseId === undefined ? undefined : eq(releaseTasks.releaseId, releaseId)).orderBy(asc(releaseTasks.offsetDays)).all();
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

  function getCityInsights(): CityInsight[] {
    return CITY_INSIGHTS;
  }

  return {
    getRelease, getReleaseById, listReleases, listHooks, chooseHook, listBounties, createBounty, getBountyDetail, reviewSubmission, getReport,
    getClipperHome, listClipperSubmissions, submitClip, listTimeline, toggleTask, getRadar, getCityInsights,
    listBountyMessages, postBountyMessage, postSubmissionComment, pickClip, getCommunity,
  };
}

export type Services = ReturnType<typeof createServices>;
