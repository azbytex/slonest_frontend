import fp from 'fastify-plugin';
import { Server } from 'socket.io';

/**
 * Menempelkan server Socket.IO ke HTTP server Fastify, tersedia sebagai `app.io`.
 * Nama event dan bentuk payload: lihat @slonest/contracts.
 *
 * @type {import('fastify').FastifyPluginAsync<{ corsOrigins: string[] }>}
 */
async function socketPlugin(app, opts) {
  const io = new Server(app.server, {
    path: '/socket.io',
    cors: { origin: opts.corsOrigins, credentials: true },
  });

  app.decorate('io', io);

  app.addHook('onClose', async () => {
    await io.close();
  });
}

export default fp(socketPlugin, { name: 'socket' });
