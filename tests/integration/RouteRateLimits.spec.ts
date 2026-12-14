import { jest } from '@jest/globals';
import { Logger } from '#shared/infra/logging/Logger.js';
import { Container } from '#/main/Container.js';
import { FakeRepositories } from '#tests/fakes/FakeRepositories.js';
import { TestServices } from '#tests/helpers/TestServices.js';
import { HttpServer, TServer } from '#shared/infra/http/HttpServer.js';
import { env } from '#shared/infra/config/env.js';

/**
 * Confere que cada rota sensível do app montado aplica o seu limite, e que
 * rotas de módulos diferentes compartilham o contador quando usam o mesmo
 * limite. Os limites em si são testados no RateLimits.spec.ts.
 */
describe('Rate limits on the routes', () => {
  let server: TServer;

  const post = (url: string, payload: object) =>
    server.inject({ method: 'POST', url, payload });

  const statuses = async (requests: (() => Promise<{ statusCode: number }>)[]) => {
    const result: number[] = [];
    for (const request of requests) result.push((await request()).statusCode);
    return result;
  };

  beforeEach(async () => {
    jest.spyOn(Logger.prototype, 'warn').mockResolvedValue();
    jest.spyOn(Logger.prototype, 'error').mockResolvedValue();
    const container = new Container(new FakeRepositories(), new TestServices());
    server = await new HttpServer(container.http, env).build();
    await server.ready();
  });

  afterEach(async () => {
    await server.close();
    jest.restoreAllMocks();
  });

  it('should limit login attempts', async () => {
    const login = () => post('/login', { username: 'admin', password: 'wrong' });
    const result = await statuses(Array.from({ length: 6 }, () => login));
    expect(result.slice(0, 5)).toEqual([401, 401, 401, 401, 401]);
    expect(result[5]).toBe(429);
  });

  it('should limit account creation', async () => {
    const create = (index: number) => () =>
      post('/users', {
        name: 'Test User',
        email: `user${index}@mail.com`,
        cellphone: '(11) 91234-1234',
        zipcode: '12345-123',
        state: 'SP',
        city: 'São Paulo',
        district: 'Centro',
        address: 'Rua A, 1',
        username: `testuser${index}`,
        password: 'Password123$',
      });
    const result = await statuses(Array.from({ length: 11 }, (_, i) => create(i)));
    expect(result.slice(0, 10).every((status) => status === 201)).toBe(true);
    expect(result[10]).toBe(429);
  });

  it('should share the code e-mail limit between users and auth routes', async () => {
    const email = { email: 'admin@admin.com' };
    const result = await statuses([
      () => post('/codes/email-verify', email),
      () => post('/codes/email-verify', email),
      () => post('/codes/email-verify', email),
      () => post('/codes/password-reset', email),
    ]);
    expect(result).toEqual([200, 200, 200, 429]);
  });

  it('should share the code verification limit between users and auth routes', async () => {
    const payload = { email: 'admin@admin.com', code: 'WRONG1' };
    const result = await statuses([
      ...Array.from({ length: 5 }, () => () => post('/users/email-verify', payload)),
      () => post('/tokens/password-reset', payload),
    ]);
    expect(result.slice(0, 5)).toEqual([401, 401, 401, 401, 401]);
    expect(result[5]).toBe(429);
  });
});
