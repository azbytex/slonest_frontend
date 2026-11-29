import { sql } from 'drizzle-orm';

/**
 * - GET /health/live  : proses hidup (dipakai Docker/PM2 healthcheck).
 * - GET /health/ready : siap melayani trafik (cek koneksi PostgreSQL).
 *
 * @type {import('fastify').FastifyPluginAsync}
 */
export async function healthRoutes(app) {
  app.get('/health/live', async () => ({ status: 'ok' }));

  app.get('/health/ready', async (_request, reply) => {
    try {
      await app.db.execute(sql`select 1`);
      return { status: 'ok', checks: { database: 'up' } };
    } catch (err) {
      app.log.warn({ err }, 'Readiness check: database down');
      return reply.code(503).send({ status: 'degraded', checks: { database: 'down' } });
    }
  });
}
