The current application is a demo. Artist endpoints and MCP have no authentication; do not expose them to untrusted networks without an authenticated gateway. Rate limits are per-process and per observed IP, reset on restart, and do not coordinate across instances. Fastify does not trust forwarded IP headers by default; configure a trusted reverse proxy and shared limits for a deployment that needs them.

Production clipper links use 32 random bytes, expire after 30 days, and can be revoked. Existing weak demo tokens are rejected in production. On a trusted machine with the intended DB_PATH, rotate or revoke one clipper with:

```
pnpm --filter @rr/backend exec tsx src/scripts/clipper-token.ts issue CLIPPER_ID
pnpm --filter @rr/backend exec tsx src/scripts/clipper-token.ts revoke CLIPPER_ID
```

The issue command prints the new secret once; distribute it securely. It immediately invalidates the previous link. Fresh production seed links must also be issued or retrieved by a trusted operator; they are not exposed through artist APIs. In nonproduction deterministic fixture links remain available for the demo and should never be used for real accounts.
