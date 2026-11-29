import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import sensible from '@fastify/sensible';
import Fastify from 'fastify';
import { healthRoutes } from './modules/health/health.routes.js';
import dbPlugin from './plugins/db.js';
import socketPlugin from './plugins/socket.js';
import { registerRealtime } from './realtime/index.js';

/** @param {import('./config/env.js').Env} env */
function buildLoggerOptions(env) {
  if (env.NODE_ENV === 'development') {
    return {
      level: env.LOG_LEVEL,
      transport: {
        target: 'pino-pretty',
        options: { translateTime: 'HH:MM:ss', ignore: 'pid,hostname' },
      },
    };
  }
  return { level: env.NODE_ENV === 'test' ? 'silent' : env.LOG_LEVEL };
}

/**
 * Factory aplikasi: dipakai oleh server.js dan oleh test (via `app.inject`).
 *
 * @param {import('./config/env.js').Env} env
 */
export async function buildApp(env) {
  const app = Fastify({ logger: buildLoggerOptions(env) });

  await app.register(sensible);
  await app.register(helmet);
  await app.register(cors, { origin: env.CORS_ORIGINS, credentials: true });

  await app.register(dbPlugin, { connectionString: env.DATABASE_URL });
  await app.register(socketPlugin, { corsOrigins: env.CORS_ORIGINS });

  await app.register(healthRoutes);
  // Rute API berversi didaftarkan di bawah prefix /v1, contoh:
  // await app.register(memoriesRoutes, { prefix: '/v1/memories' });

  registerRealtime(app);

  return app;
}
