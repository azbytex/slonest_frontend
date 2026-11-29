import { io as connect } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';

describe('backend app', () => {
  /** @type {import('fastify').FastifyInstance} */
  let app;

  beforeAll(async () => {
    const env = loadEnv({
      NODE_ENV: 'test',
      // Port 1 sengaja tidak bisa dihubungi: readiness harus melaporkan database down.
      DATABASE_URL: 'postgresql://slonest:slonest@127.0.0.1:1/slonest',
    });
    app = await buildApp(env);
    await app.listen({ host: '127.0.0.1', port: 0 });
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health/live -> 200', async () => {
    const res = await app.inject({ method: 'GET', url: '/health/live' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: 'ok' });
  });

  it('GET /health/ready -> 503 saat database tidak tersedia', async () => {
    const res = await app.inject({ method: 'GET', url: '/health/ready' });
    expect(res.statusCode).toBe(503);
    expect(res.json()).toMatchObject({ checks: { database: 'down' } });
  });

  it('menerima koneksi Socket.IO', async () => {
    const { port } = /** @type {import('node:net').AddressInfo} */ (app.server.address());
    const client = connect(`http://127.0.0.1:${port}`, {
      path: '/socket.io',
      transports: ['websocket'],
    });
    await new Promise((resolve, reject) => {
      client.once('connect', () => resolve(undefined));
      client.once('connect_error', reject);
    });
    expect(client.connected).toBe(true);
    client.disconnect();
  });
});
