import Fastify from 'fastify';
import fastifyCookie from '@fastify/cookie';
import { RefreshTokenCookie } from './RefreshTokenCookie.js';

describe('RefreshTokenCookie', () => {
  const buildServer = async () => {
    const server = Fastify();
    await server.register(fastifyCookie);
    const cookie = new RefreshTokenCookie();
    server.post('/login', async (_request, reply) => {
      cookie.set(reply, 'refresh-jwt');
      return { success: true };
    });
    server.post('/logout', async (_request, reply) => {
      cookie.clear(reply);
      return { success: true };
    });
    await server.ready();
    return server;
  };

  it('should only send the cookie to the refresh route', async () => {
    const server = await buildServer();
    const response = await server.inject({ method: 'POST', url: '/login' });
    const header = String(response.headers['set-cookie']);

    expect(header).toContain('refreshToken=refresh-jwt');
    expect(header).toContain('Path=/tokens/refresh');
    expect(header).toContain('HttpOnly');
    expect(header).toContain('Secure');
    expect(header).toContain('SameSite=Strict');
    // A mesma validade do refresh token: 7 dias.
    expect(header).toContain('Max-Age=604800');
    await server.close();
  });

  it('should clear the cookie with the same path, from any route', async () => {
    const server = await buildServer();
    const response = await server.inject({ method: 'POST', url: '/logout' });
    const header = String(response.headers['set-cookie']);

    expect(header).toContain('refreshToken=;');
    expect(header).toContain('Path=/tokens/refresh');
    expect(header).toMatch(/Expires=Thu, 01 Jan 1970|Max-Age=0/);
    await server.close();
  });
});
