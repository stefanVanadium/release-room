import { randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { openDb, schema } from '../db';

const [action, id] = process.argv.slice(2);
if (!id || !['issue', 'revoke'].includes(action)) throw new Error('Usage: pnpm --filter @rr/backend exec tsx src/scripts/clipper-token.ts issue|revoke CLIPPER_ID');
const db = openDb();
const clipper = db.select().from(schema.clippers).where(eq(schema.clippers.id, id)).get();
if (!clipper) throw new Error('clipper not found');
if (action === 'issue') {
  const token = randomBytes(32).toString('base64url');
  db.update(schema.clippers).set({ token, tokenExpiresAt: new Date(Date.now() + 30 * 86400000).toISOString(), tokenRevokedAt: null }).where(eq(schema.clippers.id, id)).run();
  process.stdout.write(`${token}\n`);
} else {
  db.update(schema.clippers).set({ tokenRevokedAt: new Date().toISOString() }).where(eq(schema.clippers.id, id)).run();
  process.stdout.write('revoked\n');
}
