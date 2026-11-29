/**
 * Titik masuk handler realtime. Logika room 2 layar (room:create, room:join,
 * phase:ketuk, ketuk:nego, phase:reda, emergency:dark, phase:beralih, story:synced)
 * saat ini masih berjalan di apps/frontend/server.mjs dan akan dipindahkan ke
 * modul-modul di folder ini secara bertahap. Gunakan konstanta SOCKET_EVENTS
 * dari @slonest/contracts untuk nama event.
 *
 * @param {import('fastify').FastifyInstance} app
 */
export function registerRealtime(app) {
  app.io.on('connection', (socket) => {
    app.log.debug({ socketId: socket.id }, 'socket connected');

    socket.on('disconnect', (reason) => {
      app.log.debug({ socketId: socket.id, reason }, 'socket disconnected');
    });
  });
}
