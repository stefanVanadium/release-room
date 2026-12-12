import Fastify, { LogController } from 'fastify';
import { z } from 'zod';
import { registerReleaseRoutes } from './releases';
import { registerClipRoutes } from './clips';
import { registerAiRoutes } from './ai/chat';
import { openDb, type Db } from './db';
import { seedIfEmpty } from './seed';
import { createBountyBody, createServices, HttpError, reviewBody } from './services';

export { platformFromUrl } from './services';

export function buildApp(options: { db?: Db; logger?: boolean } = {}) {
  const db = options.db ?? openDb();
  seedIfEmpty(db);
  const app = Fastify({ logger: options.logger ?? process.env.NODE_ENV !== 'test', logController: new LogController({ disableRequestLogging: true }) });
  const buckets = new Map<string, { count: number; until: number }>();
  let nextBucketSweep = 0;
  app.addHook('onRequest', async (req, reply) => {
    const path = req.url.split('?')[0];
    if (!path.startsWith('/api/')) return;
    reply.header('X-Content-Type-Options', 'nosniff').header('Referrer-Policy', 'no-referrer').header('X-Frame-Options', 'DENY').header('Cache-Control', 'no-store');
    const group = /^\/api\/c(?:\/|$)/.test(path) ? 'portal' : /^\/api\/ai(?:\/|$)/.test(path) ? 'ai' : req.method === 'POST' && path === '/api/releases' ? 'upload' : undefined;
    if (!group) return;
    const now = Date.now();
    const key = `${group}:${req.ip}`;
    let bucket = buckets.get(key);
    if (!bucket || bucket.until <= now) {
      if (buckets.size >= 10000) {
        if (nextBucketSweep <= now) {
          for (const [k, value] of buckets) if (value.until <= now) buckets.delete(k);
          nextBucketSweep = now + 1000;
        }
        if (buckets.size >= 10000 && !buckets.has(key)) return reply.header('Retry-After', '60').code(429).send({ error: 'rate limit exceeded' });
      }
      bucket = { count: 0, until: now + 60000 };
      buckets.set(key, bucket);
    }
    const limit = group === 'portal' ? 120 : group === 'ai' ? 30 : 5;
    if (++bucket.count > limit) return reply.header('Retry-After', String(Math.max(1, Math.ceil((bucket.until - now) / 1000)))).code(429).send({ error: 'rate limit exceeded' });
  });

  app.setErrorHandler((err: unknown, _req, reply) => {
    if (err instanceof z.ZodError) return reply.status(400).send({ error: 'validation', issues: err.issues });
    if (err instanceof HttpError && err.status < 500) return reply.status(err.status).send({ error: err.message });
    const e = err as { statusCode?: number; message?: string; name?: string };
    const status = err instanceof HttpError ? err.status : e.statusCode ?? 500;
    if (status >= 500) {
      reply.log.error({ status, errorType: e.name ?? 'Error' }, 'request failed');
      if (process.env.NODE_ENV === 'production') return reply.status(status).send({ error: 'internal server error' });
    }
    return reply.status(status).send({ error: e.message ?? 'error' });
  });

  const services = createServices(db);

  app.register(async (api) => {
    const params = z.record(z.string(), z.string().refine((value) => value.trim().length > 0));
    const query = z.strictObject({});
    const emptyBody = query.optional();

    api.addHook('preValidation', async (req) => {
      if (!req.routeOptions.url) return;
      params.parse(req.params);
      if (!(req.method === 'POST' && req.routeOptions.url === '/api/releases')) query.parse(req.query);
    });

    api.get('/release', async () => services.getRelease());

    api.get('/hooks', async () => services.listHooks());

    api.post<{ Params: { id: string } }>('/hooks/:id/choose', async (req) => {
      emptyBody.parse(req.body);
      return services.chooseHook(req.params.id);
    });

    api.get('/bounties', async () => services.listBounties());

    api.post('/bounties', async (req, reply) => reply.status(201).send(services.createBounty(createBountyBody.parse(req.body))));

    api.get<{ Params: { id: string } }>('/bounties/:id', async (req) => services.getBountyDetail(req.params.id));

    api.post<{ Params: { id: string } }>('/submissions/:id/review', async (req) => services.reviewSubmission(req.params.id, reviewBody.parse(req.body).status));

    api.get<{ Params: { id: string } }>('/bounties/:id/messages', async (req) => services.listBountyMessages(req.params.id));
    api.post<{ Params: { id: string } }>('/bounties/:id/messages', async (req, reply) => reply.status(201).send(services.postBountyMessage(req.params.id, req.body)));
    api.post<{ Params: { id: string } }>('/submissions/:id/comments', async (req, reply) => reply.status(201).send(services.postSubmissionComment(req.params.id, req.body)));
    api.put<{ Params: { id: string } }>('/bounties/:id/clip-of-week', async (req) => services.pickClip(req.params.id, req.body));
    api.get<{ Params: { token: string; bountyId: string } }>('/c/:token/bounties/:bountyId/messages', async (req) => services.listBountyMessages(req.params.bountyId, req.params.token));
    api.post<{ Params: { token: string; bountyId: string } }>('/c/:token/bounties/:bountyId/messages', async (req, reply) => reply.status(201).send(services.postBountyMessage(req.params.bountyId, req.body, req.params.token)));
    api.get<{ Params: { token: string; bountyId: string } }>('/c/:token/bounties/:bountyId/community', async (req) => services.getCommunity(req.params.token, req.params.bountyId));

    api.get<{ Params: { id: string } }>('/bounties/:id/report', async (req) => services.getReport(req.params.id));

    api.get<{ Params: { token: string } }>('/c/:token', async (req) => services.getClipperHome(req.params.token));

    api.get<{ Params: { token: string } }>('/c/:token/submissions', async (req) => services.listClipperSubmissions(req.params.token));

    api.post<{ Params: { token: string } }>('/c/:token/submissions', async (req, reply) => {
      const { submission, created } = services.submitClip(req.params.token, req.body);
      return created ? reply.status(201).send(submission) : submission;
    });

    api.get('/timeline', async () => services.listTimeline());

    api.post<{ Params: { id: string } }>('/timeline/:id/toggle', async (req) => {
      emptyBody.parse(req.body);
      return services.toggleTask(req.params.id);
    });

    api.get('/radar', async () => services.getRadar());
    api.get('/radar/city-insights', async () => services.getCityInsights());
    registerReleaseRoutes(api, db, services);
    registerAiRoutes(api, services);
    registerClipRoutes(api, db);
  }, { prefix: '/api' });

  return app;
}
