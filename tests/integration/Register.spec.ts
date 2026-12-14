import { Container } from '#/main/Container.js';
import { FakeRepositories } from '#tests/fakes/FakeRepositories.js';
import { LoggerFake } from '#tests/fakes/LoggerFake.js';
import { MailFake } from '#tests/fakes/MailFake.js';
import { TestServices } from '#tests/helpers/TestServices.js';
import { HttpServer, TServer } from '#shared/infra/http/HttpServer.js';
import { env } from '#shared/infra/config/env.js';

describe('Registration', () => {
  const body = {
    name: 'New User',
    email: 'new@mail.com',
    cellphone: '(11) 91234-1234',
    zipcode: '12345-123',
    state: 'SP',
    city: 'São Paulo',
    district: 'Centro',
    address: 'Rua A, 1',
    username: 'newuser1',
    password: 'Password123$',
  };

  const build = async (mail: MailFake, logger: LoggerFake): Promise<TServer> => {
    const container = new Container(
      new FakeRepositories(),
      new TestServices({ mail, logger }),
    );
    const server = await new HttpServer(container.http, env, container.logger).build();
    await server.ready();
    return server;
  };

  // O envio roda em segundo plano: espera as promessas pendentes.
  const flush = () => new Promise((resolve) => setImmediate(resolve));

  it('should send the verification code to the new e-mail', async () => {
    const mail = new MailFake();
    const server = await build(mail, new LoggerFake());

    const response = await server.inject({ method: 'POST', url: '/users', payload: body });
    await flush();

    expect(response.statusCode).toBe(201);
    expect(mail.sent).toHaveLength(1);
    expect(mail.sent[0].to[0].address).toBe('new@mail.com');
    await server.close();
  });

  it('should answer 201 and log the error when the SMTP fails', async () => {
    const mail = new MailFake();
    const error = new Error('SMTP unavailable');
    mail.send = async () => {
      throw error;
    };
    const logger = new LoggerFake();
    const server = await build(mail, logger);

    const response = await server.inject({ method: 'POST', url: '/users', payload: body });
    await flush();

    expect(response.statusCode).toBe(201);
    expect(response.json().user.email).toBe('new@mail.com');
    expect(logger.entries).toContainEqual({
      level: 'error',
      value: error,
      context: { endpoint: 'VerificationCodeMail' },
    });
    await server.close();
  });
});
