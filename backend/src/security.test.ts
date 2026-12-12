import { randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterEach, expect, it, vi } from 'vitest';
process.env.DB_PATH = ':memory:';
process.env.NODE_ENV = 'test';
const { buildApp } = await import('./app');
const { openDb, schema } = await import('./db');
const { seedIfEmpty } = await import('./seed');
const { createServices } = await import('./services');
afterEach(() => vi.unstubAllEnvs());

it('limits portal, AI, and upload before parsing and returns security headers', async () => {
  const app = buildApp();
  try {
    for (const [url, limit, method] of [['/api/c/invalid', 120, 'GET'], ['/api/ai/chat', 30, 'POST'], ['/api/releases?title=x', 5, 'POST']] as const) {
      let res;
      for (let i = 0; i <= limit; i++) res = await app.inject({ method, url, headers: method === 'POST' ? { 'content-type': 'application/json' } : {}, payload: method === 'POST' ? '{invalid' : undefined });
      expect(res!.statusCode).toBe(429);
      expect(res!.headers['retry-after']).toBeTruthy();
      expect(res!.headers['x-content-type-options']).toBe('nosniff');
      expect(res!.headers['referrer-policy']).toBe('no-referrer');
      expect(res!.headers['x-frame-options']).toBe('DENY');
      expect(res!.headers['cache-control']).toBe('no-store');
    }
  } finally { await app.close(); }
});

it('expires and revokes strong tokens and denies legacy tokens in production', () => {
  const db = openDb(); seedIfEmpty(db);
  const services = createServices(db);
  const clipper = db.select().from(schema.clippers).get()!;
  expect(services.getClipperHome(clipper.token)).toBeTruthy();
  vi.stubEnv('NODE_ENV', 'production');
  expect(() => services.getClipperHome(clipper.token)).toThrow('clipper not found');
  const token = randomBytes(32).toString('base64url');
  db.update(schema.clippers).set({ token, tokenExpiresAt: new Date(Date.now() + 60000).toISOString() }).where(eq(schema.clippers.id, clipper.id)).run();
  expect(services.getClipperHome(token)).toBeTruthy();
  db.update(schema.clippers).set({ tokenExpiresAt: new Date(Date.now() - 1).toISOString() }).where(eq(schema.clippers.id, clipper.id)).run();
  expect(() => services.getClipperHome(token)).toThrow('clipper not found');
  db.update(schema.clippers).set({ tokenExpiresAt: new Date(Date.now() + 60000).toISOString(), tokenRevokedAt: new Date().toISOString() }).where(eq(schema.clippers.id, clipper.id)).run();
  expect(() => services.getClipperHome(token)).toThrow('clipper not found');
});

it('only provides an active demo token in nonproduction bounty detail', () => {
  const db = openDb(); seedIfEmpty(db);
  const services = createServices(db);
  const token = services.getBountyDetail('bounty-1').demoClipperToken;
  expect(token).toMatch(/^clip[0-9a-f]{8}$/);
  db.update(schema.clippers).set({ tokenRevokedAt: new Date().toISOString() }).run();
  expect(services.getBountyDetail('bounty-1').demoClipperToken).toBeUndefined();
  expect(services.getBountyDetail('bounty-1').submissions.every((s) => !s.clipper.token)).toBe(true);
  vi.stubEnv('NODE_ENV', 'production');
  expect(services.getBountyDetail('bounty-1')).not.toHaveProperty('demoClipperToken');
});

it('never exposes production clipper credentials in bounty detail or report', async () => {
  vi.stubEnv('NODE_ENV', 'production');
  const app = buildApp();
  app.get('/api/test-error', async () => { throw new Error('/secret/path'); });
  try {
    const failure = await app.inject('/api/test-error');
    expect(failure.statusCode).toBe(500);
    expect(failure.json()).toEqual({ error: 'internal server error' });
    const detail = await app.inject('/api/bounties/bounty-1');
    const report = await app.inject('/api/bounties/bounty-1/report');
    for (const response of [detail, report]) {
      expect(response.statusCode).toBe(200);
      expect(response.body).not.toContain('"token"');
      expect(response.body).not.toContain('demoClipperToken');
      expect(response.body).not.toContain('tokenExpiresAt');
      expect(response.body).not.toContain('tokenRevokedAt');
      expect(response.headers['cache-control']).toBe('no-store');
    }
  } finally { await app.close(); }
});
