import Fastify from 'fastify';
import { AppError, NotFoundError } from '#shared/domain/errors/AppError.js';

// Fora da lista do HttpErrorHandler: têm que virar 500.
class UnmappedError extends AppError {}
class SubclassOfMapped extends NotFoundError {}
import { HttpErrorHandler } from './HttpErrorHandler.js';

describe('HttpErrorHandler', () => {
  const buildServer = async () => {
    const logged: unknown[] = [];
    const warned: unknown[] = [];
    let handled = () => {};
    const errorHandled = new Promise<void>((resolve) => (handled = resolve));
    let started = () => {};
    const clientGoneStarted = new Promise<void>((resolve) => (started = resolve));
    const logger = {
      error: async (error: unknown) => {
        logged.push(error);
        handled();
      },
      warn: async (warning: unknown) => {
        warned.push(warning);
        handled();
      },
    };

    const server = Fastify({ bodyLimit: 100 });
    server.setErrorHandler(new HttpErrorHandler(logger).handle);

    server.get('/not-found', async () => {
      throw new NotFoundError('User not found.');
    });
    server.get('/exception-500', async () => {
      throw new UnmappedError('SMTP auth failed for host');
    });
    server.get('/subclass-of-mapped', async () => {
      throw new SubclassOfMapped('internal detail');
    });
    server.get('/unexpected', async () => {
      throw new Error('Invalid `prisma.user.findUnique()`: column users.secret');
    });
    server.get('/thrown-object', async () => {
      throw { detail: 'internal detail' };
    });
    server.post('/echo', async (request) => request.body);
    server.post('/fails-after-await', async () => {
      await new Promise((resolve) => setTimeout(resolve, 100));
      throw new Error('connect ECONNREFUSED');
    });
    server.post('/client-gone', async (request) => {
      started();
      await new Promise((resolve) => request.raw.socket.once('close', resolve));
      throw new Error('connect ECONNREFUSED');
    });

    await server.ready();
    return { server, logged, warned, errorHandled, clientGoneStarted };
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

  it('should hide the message of an unmapped AppError and log the original error', async () => {
    const { server, logged } = await buildServer();
    const response = await server.inject({ method: 'GET', url: '/exception-500' });
    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({ message: 'Internal server error.' });
    expect(response.body).not.toContain('SMTP');
    expect((logged[0] as Error).message).toBe('SMTP auth failed for host');
    await server.close();
  });

  it('should map only the exact error class, not its subclasses', async () => {
    const { server } = await buildServer();
    const response = await server.inject({ method: 'GET', url: '/subclass-of-mapped' });
    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({ message: 'Internal server error.' });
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

  describe('with a real connection', () => {
    const post = (url: string, signal?: AbortSignal) =>
      fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{"a":1}',
        signal,
      });

    it('should answer 500 when a request with a body fails after an await', async () => {
      const { server, logged, warned } = await buildServer();
      const address = await server.listen({ port: 0, host: '127.0.0.1' });
      const response = await post(`${address}/fails-after-await`);
      expect(response.status).toBe(500);
      expect(logged).toHaveLength(1);
      expect(warned).toHaveLength(0);
      await server.close();
    });

    it('should log as a warning when the client closes the connection', async () => {
      const { server, logged, warned, errorHandled, clientGoneStarted } =
        await buildServer();
      const address = await server.listen({ port: 0, host: '127.0.0.1' });
      const controller = new AbortController();
      const request = post(`${address}/client-gone`, controller.signal);
      await clientGoneStarted;
      controller.abort();
      await expect(request).rejects.toThrow();
      await errorHandled;
      expect(warned).toHaveLength(1);
      expect(logged).toHaveLength(0);
      await server.close();
    });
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
