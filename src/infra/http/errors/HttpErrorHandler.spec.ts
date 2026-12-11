import Fastify from 'fastify';
import { Exception } from '#/Exception.js';
import { HttpErrorHandler } from './HttpErrorHandler.js';

describe('HttpErrorHandler', () => {
  const buildServer = async () => {
    const logged: unknown[] = [];
    const warned: unknown[] = [];
    const logger = {
      error: async (error: unknown) => {
        logged.push(error);
      },
      warn: async (warning: unknown) => {
        warned.push(warning);
      },
    };

    const server = Fastify({ bodyLimit: 100 });
    server.setErrorHandler(new HttpErrorHandler(logger).handle);

    server.get('/not-found', async () => {
      throw new Exception({ code: 404, message: 'User not found.' });
    });
    server.get('/exception-500', async () => {
      throw new Exception({ code: 500, message: 'SMTP auth failed for host' });
    });
    server.get('/unexpected', async () => {
      throw new Error('Invalid `prisma.user.findUnique()`: column users.secret');
    });
    server.get('/thrown-object', async () => {
      throw { detail: 'internal detail' };
    });
    server.post('/echo', async (request) => request.body);

    await server.ready();
    return { server, logged, warned };
  };

  it('should keep the status and message of business exceptions', async () => {
    const { server } = await buildServer();
    const response = await server.inject({ method: 'GET', url: '/not-found' });
    expect(response.statusCode).toBe(404);
    expect(response.json().message).toBe('User not found.');
    await server.close();
  });

  it('should log 4xx errors as warnings and 5xx errors as errors', async () => {
    const { server, logged, warned } = await buildServer();
    await server.inject({ method: 'GET', url: '/not-found' });
    await server.inject({
      method: 'POST',
      url: '/echo',
      headers: { 'content-type': 'application/json' },
      payload: '{',
    });
    expect(warned).toHaveLength(2);
    expect(logged).toHaveLength(0);

    await server.inject({ method: 'GET', url: '/unexpected' });
    await server.inject({ method: 'GET', url: '/exception-500' });
    expect(warned).toHaveLength(2);
    expect(logged).toHaveLength(2);
    await server.close();
  });

  it('should hide the message of 5xx exceptions and log the original error', async () => {
    const { server, logged } = await buildServer();
    const response = await server.inject({ method: 'GET', url: '/exception-500' });
    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({ message: 'Internal server error.' });
    expect(response.body).not.toContain('SMTP');
    expect((logged[0] as Exception).message).toBe('SMTP auth failed for host');
    await server.close();
  });

  it('should hide the message of unexpected errors and log the original error', async () => {
    const { server, logged } = await buildServer();
    const response = await server.inject({ method: 'GET', url: '/unexpected' });
    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({ message: 'Internal server error.' });
    expect(response.body).not.toContain('prisma');
    expect((logged[0] as Error).message).toContain('prisma.user.findUnique');
    await server.close();
  });

  it('should answer 500 when something other than an Error is thrown', async () => {
    const { server } = await buildServer();
    const response = await server.inject({ method: 'GET', url: '/thrown-object' });
    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({ message: 'Internal server error.' });
    await server.close();
  });

  it('should answer 400 for an invalid JSON body instead of 500', async () => {
    const { server } = await buildServer();
    const response = await server.inject({
      method: 'POST',
      url: '/echo',
      headers: { 'content-type': 'application/json' },
      payload: '{"username": ',
    });
    expect(response.statusCode).toBe(400);
    await server.close();
  });

  it('should answer 413 for a body larger than the limit instead of 500', async () => {
    const { server } = await buildServer();
    const response = await server.inject({
      method: 'POST',
      url: '/echo',
      payload: { address: 'x'.repeat(200) },
    });
    expect(response.statusCode).toBe(413);
    await server.close();
  });

  it('should answer 415 for an unsupported content-type instead of 500', async () => {
    const { server } = await buildServer();
    const response = await server.inject({
      method: 'POST',
      url: '/echo',
      headers: { 'content-type': 'application/xml' },
      payload: '<user />',
    });
    expect(response.statusCode).toBe(415);
    await server.close();
  });
});
