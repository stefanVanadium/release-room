// backend/.env is optional (gitignored); exported variables win over it
try { process.loadEnvFile(); } catch {}
import { buildApp } from './app';

const app = buildApp();
app.listen({ port: Number(process.env.PORT ?? 3001), host: '0.0.0.0' }).catch((err) => {
  app.log.error(err);
  process.exit(1);
});
