import { randomBytes } from 'node:crypto';
import { payout } from '@rr/shared/calc';
import type { Platform, PlatformRate } from '@rr/shared/types';
import { count } from 'drizzle-orm';
import type { Db } from './db';
import { schema } from './db';
import { hashString, mockStats, mulberry32 } from './mock';

// Fixed anchor ("today" for the demo) so all series are identical on every run.
const TODAY = '2026-12-13';
const RELEASE_DATE = '2026-10-30';
const BOUNTY_START = '2026-12-01';
const BOUNTY_END = '2026-12-31';

const addDays = (iso: string, n: number) => {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const PLATFORMS: PlatformRate[] = [
  { platform: 'tiktok', ratePer1k: 2, minViews: 1000, maxPayout: 150 },
  { platform: 'instagram', ratePer1k: 1.5, minViews: 1500, maxPayout: 120 },
  { platform: 'youtube', ratePer1k: 1, minViews: 2000, maxPayout: 100 },
];

const LYRICS = `Streetlights flicker, I'm chasing your shadow
Midnight in the city, we're running on echo
Neon hearts, burning through the night
Neon hearts, we're alive, we're alive
Hold me closer when the bass drops low
Neon hearts, never letting go`;

const HANDLES = ['luna.edits', 'vibe.vault', 'clipwave', 'sora.cuts', 'nova.reels', 'beatchaser', 'pixel.pulse', 'moodboardmia',
  'reelrico', 'kaito.clips', 'sunset.sync', 'drop.diary', 'echo.edit', 'tempo.tara', 'frame.fox', 'glitchgirl', 'hypeharbor',
  'cutbyzoe', 'wavelength.wes', 'loopking', 'aura.clips', 'twilight.tv', 'riff.raff.reels', 'bassline.bea', 'fanpage.mara',
  ...Array.from({ length: 25 }, (_, i) => `creator.${String(i + 26).padStart(2, '0')}`)];

export function seedIfEmpty(db: Db) {
  const [{ n }] = db.select({ n: count() }).from(schema.releases).all();
  if (n === 0) seed(db);
}

export function seed(db: Db) {
  const rnd = mulberry32(20261212);
  const pick = (min: number, max: number) => min + rnd() * (max - min);
  const extraClipperRnd = mulberry32(20261213);

  db.insert(schema.artists).values({ id: 'artist-1', name: 'Mara Vane', imageUrl: '/storage/photos/artist-mara-vane.webp' }).run();
  db.insert(schema.releases).values({
    id: 'release-1', artistId: 'artist-1', title: 'Neon Hearts', releaseDate: RELEASE_DATE,
    coverUrl: '/storage/photos/cover-neon-hearts.webp', audioUrl: '/storage/neon-hearts.mp3', lyrics: LYRICS,
  }).run();

  const hookDefs = [
    { id: 'hook-1', startSec: 42, endSec: 57, label: 'chorus', scores: { hook: 94, energy: 88, lyric: 92, trend: 90 }, lyricLine: 'Neon hearts, burning through the night', chosen: true },
    { id: 'hook-2', startSec: 78, endSec: 93, label: 'drop', scores: { hook: 86, energy: 95, lyric: 70, trend: 85 }, lyricLine: 'Hold me closer when the bass drops low', chosen: false },
    { id: 'hook-3', startSec: 28, endSec: 42, label: 'pre-chorus', scores: { hook: 74, energy: 70, lyric: 78, trend: 66 }, lyricLine: "Midnight in the city, we're running on echo", chosen: false },
    { id: 'hook-4', startSec: 12, endSec: 27, label: 'verse', scores: { hook: 62, energy: 58, lyric: 71, trend: 55 }, lyricLine: "Streetlights flicker, I'm chasing your shadow", chosen: false },
  ] as const;
  for (const h of hookDefs) {
    const s = h.scores;
    db.insert(schema.hooks).values({
      ...h, scores: { ...s }, releaseId: 'release-1',
      score: Math.round((s.hook + s.energy + s.lyric + s.trend) / 4),
    }).run();
  }

  // Clippers
  const clippers = HANDLES.map((handle, i) => {
    const clipperRnd = i < 25 ? rnd : extraClipperRnd;
    const platform: Platform = (['tiktok', 'tiktok', 'instagram', 'youtube'] as const)[Math.floor(clipperRnd() * 4)];
    const token = process.env.NODE_ENV === 'production' ? randomBytes(32).toString('base64url') : 'clip' + hashString('token-' + handle).toString(16).padStart(8, '0');
    const tokenExpiresAt = process.env.NODE_ENV === 'production' ? new Date(Date.now() + 30 * 86400000).toISOString() : null;
    const c = { id: 'clipper-' + String(i + 1).padStart(2, '0'), handle, platform, followers: Math.round(2000 + Math.pow(clipperRnd(), 2.5) * 400000), token, tokenExpiresAt };
    db.insert(schema.clippers).values(c).run();
    return c;
  });

  // Submissions
  const rates = new Map(PLATFORMS.map((p) => [p.platform, p]));
  const flaggedIdx = new Set([4, 11, 19, 26, 33]);
  const subs = Array.from({ length: 40 }, (_, i) => {
    const clipper = clippers[(i * 7) % 25];
    const code = hashString('code-' + i).toString(36);
    const url = clipper.platform === 'tiktok' ? `https://www.tiktok.com/@${clipper.handle}/video/${7300000000000000000n + BigInt(hashString('v' + i))}`
      : clipper.platform === 'instagram' ? `https://www.instagram.com/reel/${code}/`
      : `https://www.youtube.com/shorts/${code}`;
    let stats = mockStats(url);
    if (flaggedIdx.has(i)) {
      // grouped just under the payout cap, abnormal like/view ratio
      const views = Math.round(pick(0.93, 0.99) * (rates.get(clipper.platform)!.maxPayout / rates.get(clipper.platform)!.ratePer1k) * 1000);
      stats = { views, likes: Math.round(views * pick(0.35, 0.55)), botScore: Math.round(pick(78, 97)), flagged: true };
    }
    const est = payout(stats.views, rates.get(clipper.platform)!);
    const status = stats.flagged ? (i % 2 ? 'rejected' : 'submitted') : i < 24 ? 'approved' : i % 9 === 0 ? 'rejected' : 'submitted';
    const submittedAt = addDays(BOUNTY_START, Math.min(12, Math.floor(i / 3))) + 'T' + String(9 + (i % 10)).padStart(2, '0') + ':00:00Z';
    return { id: 'sub-' + String(i + 1).padStart(2, '0'), bountyId: 'bounty-1', clipperId: clipper.id, url, platform: clipper.platform,
      ...stats, soundId: i % 2 === 0 ? 'neon-original' : 'neon-chorus', status: status as 'approved' | 'rejected' | 'submitted', estimatedPayout: est,
      payout: status === 'approved' ? est : null, submittedAt };
  });
  for (const s of subs) db.insert(schema.submissions).values(s).run();
  const spent = Math.round(subs.reduce((a, s) => a + (s.payout ?? 0), 0) * 100) / 100;

  db.insert(schema.bounties).values({
    sounds: [
      { id: 'neon-original', title: 'Neon Hearts', artist: 'Mara Vane', previewUrl: '/storage/neon-hearts.mp3', startSec: 78, endSec: 93 },
      { id: 'neon-chorus', title: 'Neon Hearts (Chorus)', artist: 'Mara Vane', previewUrl: '/storage/neon-hearts.mp3', startSec: 42, endSec: 57 },
    ],
    id: 'bounty-1', releaseId: 'release-1', hookId: 'hook-1', title: 'Neon Hearts: chorus challenge',
    brief: 'Make a clip with the chorus of Neon Hearts (0:42-0:57). Show your city at night. Tag @maravane and use the official sound.',
    status: 'active', platforms: PLATFORMS,
    rules: ['Use the official Neon Hearts sound', 'Clip must stay public for 30 days', 'No bought views or engagement', 'Min. 1,000 views to qualify'],
    sponsor: { name: 'Night City', budgetUsd: 1000, requiredMention: '@nightcity' },
    budget: 3000, spent, startsAt: BOUNTY_START, endsAt: BOUNTY_END,
  }).run();

  const starterClips = [
    { id: 'starter-clip-1', hookId: 'hook-1', style: 'pulse' },
    { id: 'starter-clip-2', hookId: 'hook-1', style: 'spotlight' },
    { id: 'starter-clip-3', hookId: 'hook-1', style: 'minimal' },
  ] as const;
  for (const clip of starterClips) {
    db.insert(schema.generatedClips).values(clip).run();
    db.insert(schema.bountyClipExamples).values({ bountyId: 'bounty-1', clipId: clip.id }).run();
  }

  db.insert(schema.bountyMessages).values([
    { id: 'message-1', bountyId: 'bounty-1', authorRole: 'artist', authorName: 'Mara Vane', body: 'Excited to see your city at night!', createdAt: '2026-12-01T10:00:00Z' },
    { id: 'message-2', bountyId: 'bounty-1', authorRole: 'clipper', authorName: clippers[0].handle, body: 'Looking forward to creating with this sound.', createdAt: '2026-12-02T10:00:00Z' },
  ]).run();

  // ViewPoints: each submission's views spread over days from its submission date (decaying)
  const days = Array.from({ length: 14 }, (_, d) => addDays(BOUNTY_START, d));
  const daily = new Map(days.map((d) => [d, 0]));
  for (const s of subs.filter((x) => x.status === 'approved')) {
    const from = days.indexOf(s.submittedAt.slice(0, 10));
    const span = days.length - from;
    const w = Array.from({ length: span }, (_, k) => Math.pow(0.7, k));
    const tot = w.reduce((a, b) => a + b, 0);
    w.forEach((x, k) => daily.set(days[from + k], daily.get(days[from + k])! + (s.views * x) / tot));
  }
  for (const [date, v] of daily) db.insert(schema.viewPoints).values({ bountyId: 'bounty-1', date, views: Math.round(v) }).run();

  // StreamPoints: 28d baseline (weekly seasonality) + 14d after start with a jump
  for (let d = -50; d < 14; d++) {
    const date = addDays(BOUNTY_START, d);
    const dow = new Date(date + 'T00:00:00Z').getUTCDay();
    const season = 1 + (dow === 5 || dow === 6 ? 0.12 : dow === 0 ? 0.05 : 0);
    const ramp = d < 0 ? 1 : 1.25 + Math.min(d, 8) * 0.08;
    const streams = Math.round(8200 * season * ramp * pick(0.94, 1.06));
    db.insert(schema.streamPoints).values({ releaseId: 'release-1', date, streams }).run();
  }

  // Timeline (P1)
  const tasks: [string, string, number, boolean][] = [
    ['Pre-release', 'Lock master and metadata', -14, true], ['Pre-release', 'Upload to distributor', -14, true],
    ['Pre-release', 'Pitch to editorial playlists', -14, true], ['Pre-release', 'Set up pre-save campaign', -10, false],
    ['Pre-release', 'Brief creators for teaser clips', -7, false], ['Pre-release', 'Publish teaser on socials', -3, true],
    ['Release', 'Release day post and story', 0, true], ['Release', 'Pin official sound on TikTok', 0, true],
    ['Release', 'Notify mailing list', 0, false], ['Post-release', 'Pick hook from first-week data', 7, true],
    ['Post-release', 'Launch clipping bounty', 14, true], ['Post-release', 'Review clips and flag bots', 21, true],
    ['Post-release', 'Pay out approved clippers', 28, true], ['Post-release', 'Campaign report to the label', 30, true],
  ];
  tasks.forEach(([phase, title, offsetDays, required], i) =>
    db.insert(schema.releaseTasks).values({ id: 'task-' + (i + 1), releaseId: 'release-1', phase, title, offsetDays, required, done: offsetDays <= 0 }).run());

  // Radar (P1)
  const sounds: [string, string, number][] = [
    ['Neon Hearts - Mara Vane', 'Mara Vane', 48200], ['Midnight Echo (sped up)', 'Kairo', 132400], ['Glass Skyline', 'Wren & The Static', 87100],
    ['Run It Back', 'DJ Solene', 214000], ['Paper Planes (slowed)', 'Oda Lin', 65300], ['Heatwave Season', 'Tomas Reyes', 39800],
    ['After Hours Ballroom', 'Mara Vane', 12900], ['Static Love', 'Nia Okoro', 74600],
  ];
  sounds.forEach(([soundName, artist, uses], i) =>
    db.insert(schema.soundSnapshots).values({ id: 'sound-' + (i + 1), soundName, artist, uses, delta24h: Math.round(uses * pick(0.01, 0.09)), date: TODAY }).run());

  // Additional campaigns keep the original demo IDs and its review queue intact.
  const extraReleases = [
    { id: 'release-2', title: 'After Hours Ballroom — Live from București', releaseDate: '2026-09-04', coverUrl: '/storage/photos/cover-after-hours.webp' },
    { id: 'release-3', title: 'The Stars We Left Behind on the Longest Night of the Year ✨', releaseDate: '2027-01-22', coverUrl: '/storage/photos/cover-the-stars.webp' },
  ];
  for (const release of extraReleases) {
    db.insert(schema.releases).values({ ...release, artistId: 'artist-1', audioUrl: '/storage/neon-hearts.mp3', lyrics: LYRICS }).run();
  }
  const extraHooks = [
    { id: 'hook-5', releaseId: 'release-2', label: 'chorus' as const, lyricLine: 'Dansează până dimineață — déjà vu', chosen: true },
    { id: 'hook-6', releaseId: 'release-2', label: 'drop' as const, lyricLine: 'A thousand lights across the room', chosen: false },
    { id: 'hook-7', releaseId: 'release-3', label: 'verse' as const, lyricLine: 'The stars we left behind ✨', chosen: true },
  ];
  extraHooks.forEach((hook, i) => db.insert(schema.hooks).values({
    ...hook, startSec: 20 + i * 15, endSec: 35 + i * 15, score: 80 + i,
    scores: { hook: 80 + i, energy: 83, lyric: 79, trend: 78 },
  }).run());

  const extraBounties = [
    { id: 'bounty-2', releaseId: 'release-2', hookId: 'hook-5', title: 'After Hours — dance challenge', status: 'ended' as const, budget: 25000, startsAt: '2026-09-10', endsAt: '2026-10-10' },
    { id: 'bounty-3', releaseId: 'release-2', hookId: 'hook-6', title: 'The longest night: share your city and the people who make it feel like home 🌃', status: 'active' as const, budget: 1250000, startsAt: '2026-11-01', endsAt: '2026-12-31' },
    { id: 'bounty-4', releaseId: 'release-3', hookId: 'hook-7', title: 'Stars — first look', status: 'draft' as const, budget: 0, startsAt: '2027-01-01', endsAt: '2027-02-01' },
    { id: 'bounty-5', releaseId: 'release-1', hookId: 'hook-2', title: 'Neon Hearts: bass drop remixes', status: 'ended' as const, budget: 50000, startsAt: '2026-10-01', endsAt: '2026-11-01' },
    { id: 'bounty-6', releaseId: 'release-3', hookId: 'hook-7', title: 'Înainte de răsărit — teaser', status: 'draft' as const, budget: 10000, startsAt: '2027-01-10', endsAt: '2027-02-10' },
  ];
  for (const bounty of extraBounties) {
    const campaignSubs = bounty.status === 'draft' ? [] : Array.from({ length: 90 }, (_, i) => {
      const clipper = clippers[(i + Number(bounty.id.slice(-1)) * 11) % clippers.length];
      const code = hashString(`${bounty.id}-${i}`).toString(36);
      const url = clipper.platform === 'tiktok' ? `https://www.tiktok.com/@${clipper.handle}/video/${7300000000000000000n + BigInt(hashString(code))}`
        : clipper.platform === 'instagram' ? `https://www.instagram.com/reel/${code}/` : `https://www.youtube.com/shorts/${code}`;
      const stats = i === 0 ? { views: 0, likes: 0, botScore: 0, flagged: false } : mockStats(url);
      const status = (i % 5 === 0 ? 'rejected' : i % 3 === 0 ? 'submitted' : 'approved') as 'rejected' | 'submitted' | 'approved';
      const estimatedPayout = payout(stats.views, rates.get(clipper.platform)!);
      return { id: `${bounty.id}-sub-${i + 1}`, bountyId: bounty.id, clipperId: clipper.id, url, platform: clipper.platform,
        ...stats, status, estimatedPayout, payout: status === 'approved' ? estimatedPayout : null,
        submittedAt: addDays(bounty.startsAt, i % 30) + 'T12:00:00Z' };
    });
    const campaignSpent = Math.round(campaignSubs.reduce((sum, sub) => sum + (sub.payout ?? 0), 0) * 100) / 100;
    db.insert(schema.bounties).values({ ...bounty, brief: 'Create a public clip with the official sound and share your story.',
      platforms: PLATFORMS, rules: ['Use the official sound', 'Keep the clip public', 'No bought engagement'], spent: campaignSpent }).run();
    for (const sub of campaignSubs) db.insert(schema.submissions).values(sub).run();
    const viewsByDate = new Map<string, number>();
    for (const sub of campaignSubs) {
      if (sub.status !== 'approved') continue;
      const date = sub.submittedAt.slice(0, 10);
      viewsByDate.set(date, (viewsByDate.get(date) ?? 0) + sub.views);
    }
    const end = bounty.endsAt < TODAY ? bounty.endsAt : TODAY;
    for (let d = -63; d <= 0; d++) {
      const date = addDays(end, d);
      db.insert(schema.viewPoints).values({ bountyId: bounty.id, date, views: viewsByDate.get(date) ?? 0 }).run();
    }
  }
  // Extend the main campaign's view history while retaining its existing daily totals.
  for (let d = -50; d < 0; d++) db.insert(schema.viewPoints).values({ bountyId: 'bounty-1', date: addDays(BOUNTY_START, d), views: 0 }).run();
  for (const release of extraReleases) {
    for (let d = -50; d < 14; d++) db.insert(schema.streamPoints).values({ releaseId: release.id,
      date: addDays(BOUNTY_START, d), streams: release.id === 'release-3' ? 0 : Math.round(pick(2000, 25000)) }).run();
    tasks.forEach(([phase, title, offsetDays, required], i) => db.insert(schema.releaseTasks).values({
      id: `${release.id}-task-${i + 1}`, releaseId: release.id, phase, title, offsetDays, required,
      done: release.id === 'release-2' && offsetDays <= 30,
    }).run());
  }
  for (let i = 0; i < 16; i++) db.insert(schema.soundSnapshots).values({ id: `sound-extra-${i + 1}`,
    soundName: i === 0 ? 'Un cântec foarte lung pentru nopțile în care orașul nu mai doarme ✨' : `Trending sound ${i + 1}`,
    artist: i === 0 ? 'Ștefan & The Midnight Orchestra' : `Artist ${i + 1}`,
    uses: i === 1 ? 0 : Math.round(pick(100, 2500000)), delta24h: i === 1 ? 0 : Math.round(pick(10, 50000)), date: TODAY }).run();
}
