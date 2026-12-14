import { env } from '#shared/infra/config/env.js';
import { Container } from '#/main/Container.js';
import { FakeRepositories } from '#tests/fakes/FakeRepositories.js';
import { TestServices } from '#tests/helpers/TestServices.js';
import { HttpServer } from './HttpServer.js';

describe('HttpServer', () => {
  // A configuração é passada ao servidor: não é preciso alterar o env global.
  const build = async (nodeEnv: typeof env.NODE_ENV) => {
    const container = new Container(new FakeRepositories(), new TestServices());
    const server = await new HttpServer(
      container.http,
      { ...env, NODE_ENV: nodeEnv },
      container.logger,
    ).build();
    await server.ready();
    return server;
  };

  it('should send security headers on API responses', async () => {
    const server = await build('production');
    // 404 do Fastify: não passa pelo handler de erros nem grava no log.
    const response = await server.inject({ method: 'GET', url: '/nao-existe' });

    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(response.headers['strict-transport-security']).toBeDefined();
    expect(response.headers['content-security-policy']).toBe(
      "default-src 'none';frame-ancestors 'none'",
    );
    expect(response.headers['x-powered-by']).toBeUndefined();
    await server.close();
  });

  it.each(['/logout', '/logout-all-devices', '/tokens/refresh'])(
    'should only accept POST on %s, which changes state',
    async (url) => {
      const server = await build('production');
      expect(server.hasRoute({ method: 'POST', url })).toBe(true);
      expect(server.hasRoute({ method: 'GET', url })).toBe(false);
      await server.close();
    },
  );

  it.each(['production', 'test'] as const)(
    'should not expose the documentation when NODE_ENV is %s',
    async (nodeEnv) => {
      const server = await build(nodeEnv);
      const response = await server.inject({
        method: 'GET',
        url: '/documentation/json',
      });
      expect(response.statusCode).toBe(404);
      await server.close();
    },
  );

  it('should expose the documentation with its own CSP in development', async () => {
    const server = await build('development');
    const json = await server.inject({
      method: 'GET',
      url: '/documentation/json',
    });
    expect(json.statusCode).toBe(200);
    expect(json.json().info).toMatchObject({
      title: `${env.APP_NAME} API`,
      description: `Documentação da ${env.APP_NAME} API`,
    });
    // As respostas de erro aparecem na documentação.
    const login = json.json().paths['/login'].post;
    expect(Object.keys(login.responses)).toEqual(
      expect.arrayContaining(['200', '400', '401', '422', '429']),
    );
    expect(login.tags).toEqual(['Authentication']);

    const page = await server.inject({
      method: 'GET',
      url: '/documentation',
    });
    expect(page.statusCode).toBe(200);
    expect(page.headers['content-security-policy']).toContain(
      "script-src 'self'",
    );
    expect(page.headers['content-security-policy']).not.toContain(
      'upgrade-insecure-requests',
    );
    await server.close();
  });
});
