import { integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import type { BountySound, HookScores, PlatformRate, Sponsor } from '@rr/shared/types';

export const artists = sqliteTable('artists', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  imageUrl: text('image_url').notNull(),
});

export const releases = sqliteTable('releases', {
  id: text('id').primaryKey(),
  artistId: text('artist_id').notNull(),
  title: text('title').notNull(),
  releaseDate: text('release_date').notNull(),
  coverUrl: text('cover_url').notNull(),
  audioUrl: text('audio_url').notNull(),
  lyrics: text('lyrics').notNull(),
});

export const hooks = sqliteTable('hooks', {
  id: text('id').primaryKey(),
  releaseId: text('release_id').notNull(),
  startSec: integer('start_sec').notNull(),
  endSec: integer('end_sec').notNull(),
  label: text('label', { enum: ['drop', 'chorus', 'pre-chorus', 'verse'] }).notNull(),
  score: integer('score').notNull(),
  scores: text('scores', { mode: 'json' }).$type<HookScores>().notNull(),
  lyricLine: text('lyric_line').notNull(),
  chosen: integer('chosen', { mode: 'boolean' }).notNull(),
});

export const bounties = sqliteTable('bounties', {
  id: text('id').primaryKey(),
  releaseId: text('release_id').notNull(),
  hookId: text('hook_id').notNull(),
  title: text('title').notNull(),
  brief: text('brief').notNull(),
  status: text('status', { enum: ['draft', 'active', 'ended'] }).notNull(),
  platforms: text('platforms', { mode: 'json' }).$type<PlatformRate[]>().notNull(),
  rules: text('rules', { mode: 'json' }).$type<string[]>().notNull(),
  sponsor: text('sponsor', { mode: 'json' }).$type<Sponsor>(),
  sounds: text('sounds', { mode: 'json' }).$type<BountySound[]>(),
  youtubeUrl: text('youtube_url'),
  budget: real('budget').notNull(),
  spent: real('spent').notNull(),
  startsAt: text('starts_at').notNull(),
  endsAt: text('ends_at').notNull(),
});

export const clippers = sqliteTable('clippers', {
  id: text('id').primaryKey(),
  handle: text('handle').notNull(),
  platform: text('platform', { enum: ['tiktok', 'instagram', 'youtube'] }).notNull(),
  followers: integer('followers').notNull(),
  token: text('token').notNull().unique(),
  tokenExpiresAt: text('token_expires_at'),
  tokenRevokedAt: text('token_revoked_at'),
});

export const submissions = sqliteTable('submissions', {
  id: text('id').primaryKey(),
  bountyId: text('bounty_id').notNull(),
  clipperId: text('clipper_id').notNull(),
  soundId: text('sound_id'),
  url: text('url').notNull(),
  platform: text('platform', { enum: ['tiktok', 'instagram', 'youtube'] }).notNull(),
  views: integer('views').notNull(),
  likes: integer('likes').notNull(),
  botScore: integer('bot_score').notNull(),
  flagged: integer('flagged', { mode: 'boolean' }).notNull(),
  status: text('status', { enum: ['submitted', 'approved', 'rejected'] }).notNull(),
  estimatedPayout: real('estimated_payout').notNull(),
  payout: real('payout'),
  submittedAt: text('submitted_at').notNull(),
});

export const viewPoints = sqliteTable('view_points', {
  bountyId: text('bounty_id').notNull(),
  date: text('date').notNull(),
  views: integer('views').notNull(),
});

export const streamPoints = sqliteTable('stream_points', {
  releaseId: text('release_id').notNull(),
  date: text('date').notNull(),
  streams: integer('streams').notNull(),
});

export const releaseTasks = sqliteTable('release_tasks', {
  id: text('id').primaryKey(),
  releaseId: text('release_id').notNull(),
  phase: text('phase').notNull(),
  title: text('title').notNull(),
  offsetDays: integer('offset_days').notNull(),
  required: integer('required', { mode: 'boolean' }).notNull(),
  done: integer('done', { mode: 'boolean' }).notNull(),
});

export const soundSnapshots = sqliteTable('sound_snapshots', {
  id: text('id').primaryKey(),
  soundName: text('sound_name').notNull(),
  artist: text('artist').notNull(),
  uses: integer('uses').notNull(),
  delta24h: integer('delta_24h').notNull(),
  date: text('date').notNull(),
});

export const bountyMessages = sqliteTable('bounty_messages', {
  id: text('id').primaryKey(), bountyId: text('bounty_id').notNull(),
  authorRole: text('author_role', { enum: ['artist', 'clipper'] }).notNull(), authorName: text('author_name').notNull(),
  body: text('body').notNull(), createdAt: text('created_at').notNull(),
});
export const submissionComments = sqliteTable('submission_comments', {
  id: text('id').primaryKey(), submissionId: text('submission_id').notNull(), body: text('body'),
  reaction: text('reaction', { enum: ['heart'] }), createdAt: text('created_at').notNull(),
});
export const clipOfWeek = sqliteTable('clip_of_week', {
  bountyId: text('bounty_id').primaryKey(), submissionId: text('submission_id').notNull(),
});

export const generatedClips = sqliteTable('generated_clips', {
  id: text('id').primaryKey(), hookId: text('hook_id').notNull(), style: text('style').notNull(),
});
export const bountyClipExamples = sqliteTable('bounty_clip_examples', {
  bountyId: text('bounty_id').notNull(), clipId: text('clip_id').notNull(),
});

export const releaseAudio = sqliteTable('release_audio', { releaseId: text('release_id').primaryKey(), extension: text('extension').notNull() });
