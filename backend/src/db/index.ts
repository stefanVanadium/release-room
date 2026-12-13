import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as schema from './schema';

// DB_PATH=':memory:' is used by tests.
export const DB_PATH = process.env.DB_PATH ?? fileURLToPath(new URL('../../data/app.db', import.meta.url));

const DDL = `
CREATE TABLE IF NOT EXISTS artists (id TEXT PRIMARY KEY, name TEXT NOT NULL, image_url TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS releases (id TEXT PRIMARY KEY, artist_id TEXT NOT NULL, title TEXT NOT NULL, release_date TEXT NOT NULL, cover_url TEXT NOT NULL, audio_url TEXT NOT NULL, lyrics TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS release_audio (release_id TEXT PRIMARY KEY, extension TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS hooks (id TEXT PRIMARY KEY, release_id TEXT NOT NULL, start_sec INTEGER NOT NULL, end_sec INTEGER NOT NULL, label TEXT NOT NULL, score INTEGER NOT NULL, scores TEXT NOT NULL, lyric_line TEXT NOT NULL, chosen INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS bounties (id TEXT PRIMARY KEY, release_id TEXT NOT NULL, hook_id TEXT NOT NULL, title TEXT NOT NULL, brief TEXT NOT NULL, status TEXT NOT NULL, platforms TEXT NOT NULL, rules TEXT NOT NULL, sponsor TEXT, sounds TEXT, youtube_url TEXT, budget REAL NOT NULL, spent REAL NOT NULL, starts_at TEXT NOT NULL, ends_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS clippers (id TEXT PRIMARY KEY, handle TEXT NOT NULL, platform TEXT NOT NULL, followers INTEGER NOT NULL, token TEXT NOT NULL UNIQUE, token_expires_at TEXT, token_revoked_at TEXT);
CREATE TABLE IF NOT EXISTS submissions (id TEXT PRIMARY KEY, bounty_id TEXT NOT NULL, clipper_id TEXT NOT NULL, url TEXT NOT NULL, platform TEXT NOT NULL, sound_id TEXT, views INTEGER NOT NULL, likes INTEGER NOT NULL, bot_score INTEGER NOT NULL, flagged INTEGER NOT NULL, status TEXT NOT NULL, estimated_payout REAL NOT NULL, payout REAL, submitted_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS bounty_messages (id TEXT PRIMARY KEY, bounty_id TEXT NOT NULL, author_role TEXT NOT NULL, author_name TEXT NOT NULL, body TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS submission_comments (id TEXT PRIMARY KEY, submission_id TEXT NOT NULL, body TEXT, reaction TEXT, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS clip_of_week (bounty_id TEXT PRIMARY KEY, submission_id TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS generated_clips (id TEXT PRIMARY KEY, hook_id TEXT NOT NULL, style TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS bounty_clip_examples (bounty_id TEXT NOT NULL, clip_id TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS view_points (bounty_id TEXT NOT NULL, date TEXT NOT NULL, views INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS stream_points (release_id TEXT NOT NULL, date TEXT NOT NULL, streams INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS release_tasks (id TEXT PRIMARY KEY, release_id TEXT NOT NULL, phase TEXT NOT NULL, title TEXT NOT NULL, offset_days INTEGER NOT NULL, required INTEGER NOT NULL, done INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sound_snapshots (id TEXT PRIMARY KEY, sound_name TEXT NOT NULL, artist TEXT NOT NULL, uses INTEGER NOT NULL, delta_24h INTEGER NOT NULL, date TEXT NOT NULL);
`;

export function openDb() {
  if (DB_PATH !== ':memory:') mkdirSync(dirname(DB_PATH), { recursive: true });
  const sqlite = new Database(DB_PATH);
  sqlite.pragma('journal_mode = WAL');
  sqlite.exec(DDL);
  sqlite.transaction(() => {
    for (const [table, column] of [['bounties', 'sponsor'], ['bounties', 'sounds'], ['bounties', 'youtube_url'], ['submissions', 'sound_id'], ['clippers', 'token_expires_at'], ['clippers', 'token_revoked_at']] as const) {
      const columns = sqlite.pragma(`table_info(${table})`) as { name: string }[];
      if (!columns.some((item) => item.name === column)) {
        sqlite.exec(`ALTER TABLE ${table} ADD COLUMN ${column} TEXT`);
      }
    }
  }).immediate();
  return drizzle(sqlite, { schema });
}
export type Db = ReturnType<typeof openDb>;
export { schema };
