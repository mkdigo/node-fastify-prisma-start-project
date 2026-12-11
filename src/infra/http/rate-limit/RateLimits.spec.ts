import Fastify from 'fastify';
import fastifyRateLimit from '@fastify/rate-limit';
import { RateLimits } from './RateLimits.js';
import { Exception } from '#/Exception.js';

describe('RateLimits', () => {
  // Mesmo cenário da aplicação: limite global ativo + limites por rota.
  const buildServer = async () => {
    const server = Fastify();
    await server.register(fastifyRateLimit, {
      global: true,
      max: 1000,
      timeWindow: '1 minute',
    });
    server.setErrorHandler((error, request, reply) => {
      if (error instanceof Exception)
        return reply.code(error.code).send({ message: error.message });
      reply.code(500).send({ message: 'Internal server error.' });
    });
    const rateLimits = new RateLimits(server);
    const ok = async () => ({ success: true });
    server.post('/login', { preHandler: rateLimits.login }, ok);
    server.post('/codes/a', { preHandler: rateLimits.codeSend }, ok);
    server.post('/codes/b', { preHandler: rateLimits.codeSend }, ok);
    await server.ready();
    return server;
  };

  type TServer = Awaited<ReturnType<typeof buildServer>>;

  const post = (server: TServer, url: string, payload: object, ip = '10.0.0.1') =>
    server.inject({ method: 'POST', url, payload, remoteAddress: ip });

  it('should limit login attempts per IP and username', async () => {
    const server = await buildServer();
    for (let i = 0; i < 5; i++) {
      const response = await post(server, '/login', { username: 'admin' });
      expect(response.statusCode).toBe(200);
    }
    const blocked = await post(server, '/login', { username: 'ADMIN ' });
    expect(blocked.statusCode).toBe(429);
    expect(blocked.headers['retry-after']).toBeDefined();

    // Outro usuário no mesmo IP ainda pode tentar.
    const other = await post(server, '/login', { username: 'user' });
    expect(other.statusCode).toBe(200);
    await server.close();
  });

  it('should limit login attempts per IP across different usernames', async () => {
    const server = await buildServer();
    for (let i = 0; i < 20; i++) {
      const response = await post(server, '/login', { username: `user${i}` });
      expect(response.statusCode).toBe(200);
    }
    const blocked = await post(server, '/login', { username: 'another' });
    expect(blocked.statusCode).toBe(429);
    await server.close();
  });

  it('should limit code e-mails per address even from different IPs', async () => {
    const server = await buildServer();
    for (let i = 0; i < 3; i++) {
      const response = await post(
        server,
        '/codes/a',
        { email: 'victim@mail.com' },
        `10.0.0.${i + 1}`,
      );
      expect(response.statusCode).toBe(200);
    }
    const blocked = await post(
      server,
      '/codes/a',
      { email: 'victim@mail.com' },
      '10.0.0.99',
    );
    expect(blocked.statusCode).toBe(429);
    expect(blocked.json().message).toMatch(/Too many requests/);
    await server.close();
  });

  it('should limit code e-mails per IP across different addresses', async () => {
    const server = await buildServer();
    for (let i = 0; i < 10; i++) {
      const response = await post(server, '/codes/a', {
        email: `user${i}@mail.com`,
      });
      expect(response.statusCode).toBe(200);
    }
    const blocked = await post(server, '/codes/a', { email: 'x@mail.com' });
    expect(blocked.statusCode).toBe(429);
    await server.close();
  });

  it('should share the code e-mail limit between the code routes', async () => {
    const server = await buildServer();
    await post(server, '/codes/a', { email: 'victim@mail.com' });
    await post(server, '/codes/b', { email: 'victim@mail.com' });
    await post(server, '/codes/a', { email: 'victim@mail.com' });
    const blocked = await post(server, '/codes/b', {
      email: 'victim@mail.com',
    });
    expect(blocked.statusCode).toBe(429);
    await server.close();
  });
});
