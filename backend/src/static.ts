import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import fastifyStatic from '@fastify/static';
import type { FastifyInstance } from 'fastify';

const dist = fileURLToPath(new URL('../../frontend/dist/', import.meta.url));

/** Serves the built frontend with an SPA fallback; no-op when frontend/dist is missing (dev uses vite). */
export function registerFrontend(app: FastifyInstance) {
  if (!existsSync(dist)) return;
  app.register(fastifyStatic, { root: dist });
  app.setNotFoundHandler((req, reply) => {
    if (req.method !== 'GET' || req.url.startsWith('/api/')) return reply.code(404).send({ message: `Route ${req.method}:${req.url} not found`, error: 'Not Found', statusCode: 404 });
    return reply.sendFile('index.html');
  });
}
