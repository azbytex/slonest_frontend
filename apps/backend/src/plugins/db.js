import { drizzle } from 'drizzle-orm/node-postgres';
import fp from 'fastify-plugin';
import pg from 'pg';
import * as schema from '../db/schema.js';

/**
 * Pool PostgreSQL + Drizzle ORM, tersedia sebagai `app.pg` dan `app.db`.
 * Pool baru membuka koneksi saat query pertama, jadi server tetap bisa start
 * walau database belum siap; status database dilaporkan oleh endpoint readiness.
 *
 * @type {import('fastify').FastifyPluginAsync<{ connectionString: string }>}
 */
async function dbPlugin(app, opts) {
  const pool = new pg.Pool({
    connectionString: opts.connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 3_000,
  });

  pool.on('error', (err) => {
    app.log.error({ err }, 'PostgreSQL pool error');
  });

  app.decorate('pg', pool);
  app.decorate('db', drizzle({ client: pool, schema }));

  app.addHook('onClose', async () => {
    await pool.end();
  });
}

export default fp(dbPlugin, { name: 'db' });
