import { jest } from '@jest/globals';
import { Logger } from '#/Logger.js';
import { IMail, TMailSend } from '#domain/services/IMail.js';
import { IRandomCode } from '#domain/services/IRandomCode.js';
import { Factory } from '#infra/factories/Factory.js';
import { UserRepositoryFake } from '#infra/database/repositories/fake/UserRepositoryFake.js';
import { CodeRepositoryFake } from '#infra/database/repositories/fake/CodeRepositoryFake.js';
import { TokenRepositoryFake } from '#infra/database/repositories/fake/TokenRepositoryFake.js';
import { HttpServer, TServer } from './HttpServer.js';

// Testes de ponta a ponta dos invariantes de segurança (ver REFACTURE.md),
// com os repositórios fake no lugar do banco.
class TestFactory extends Factory {
  public static override(key: string, instance: unknown): void {
    this.instances.set(key, instance);
  }

  public static reset(): void {
    this.instances.clear();
  }
}

class MailFake implements IMail {
  public sent: TMailSend[] = [];

  async send(input: TMailSend): Promise<void> {
    this.sent.push(input);
  }
}

const CODE = 'ABC123';

class RandomCodeFake implements IRandomCode {
  number(): string {
    return CODE;
  }

  alphanumeric(): string {
    return CODE;
  }
}

describe('Security invariants (HTTP)', () => {
  let server: TServer;
  let userRepository: UserRepositoryFake;
  let mail: MailFake;

  const admin = { username: 'admin', password: 'admin', email: 'admin@admin.com' };
  const unverifiedEmail = 'user@mail.com';

  // O envio dos códigos nas rotas públicas não espera o SMTP.
  const flushBackgroundMail = () => new Promise((resolve) => setTimeout(resolve, 0));

  const post = (url: string, payload?: object, token?: string) =>
    server.inject({
      method: 'POST',
      url,
      payload,
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });

  const getMe = (token: string) =>
    server.inject({
      method: 'GET',
      url: '/me',
      headers: { authorization: `Bearer ${token}` },
    });

  const refresh = (refreshToken: string) =>
    server.inject({
      method: 'POST',
      url: '/tokens/refresh',
      cookies: { refreshToken },
    });

  const refreshCookie = (response: Awaited<ReturnType<typeof post>>) =>
    response.cookies.find((cookie) => cookie.name === 'refreshToken');

  const login = async () => {
    const response = await post('/login', {
      username: admin.username,
      password: admin.password,
    });
    expect(response.statusCode).toBe(200);
    return {
      token: response.json().token as string,
      refreshToken: refreshCookie(response)!.value,
    };
  };

  const passwordResetToken = async () => {
    await post('/codes/password-reset', { email: admin.email });
    const response = await post('/tokens/password-reset', {
      email: admin.email,
      code: CODE,
    });
    expect(response.statusCode).toBe(200);
    return response.json().token as string;
  };

  beforeEach(async () => {
    jest.spyOn(Logger.prototype, 'warn').mockResolvedValue();
    jest.spyOn(Logger.prototype, 'error').mockResolvedValue();

    userRepository = new UserRepositoryFake();
    mail = new MailFake();
    TestFactory.reset();
    TestFactory.override('userRepository', userRepository);
    TestFactory.override('codeRepository', new CodeRepositoryFake());
    TestFactory.override('tokenRepository', new TokenRepositoryFake());
    TestFactory.override('mail', mail);
    TestFactory.override('randomCode', new RandomCodeFake());

    server = await new HttpServer().build();
    await server.ready();
  });

  afterEach(async () => {
    await server.close();
    TestFactory.reset();
    jest.restoreAllMocks();
  });

  describe('account enumeration', () => {
    it.each(['/codes/email-verify', '/codes/password-reset'])(
      'should answer %s the same way whether the email exists or not',
      async (url) => {
        const existing = await post(url, { email: unverifiedEmail });
        const missing = await post(url, { email: 'nobody@mail.com' });
        await flushBackgroundMail();

        expect(existing.statusCode).toBe(200);
        expect(missing.statusCode).toBe(existing.statusCode);
        expect(missing.json()).toStrictEqual(existing.json());
        expect(mail.sent).toHaveLength(1);
        expect(mail.sent[0].to[0].address).toBe(unverifiedEmail);
      },
    );

    it.each(['/codes/email-verify', '/codes/password-reset'])(
      'should answer %s without waiting for the email to be sent',
      async (url) => {
        jest.spyOn(mail, 'send').mockReturnValue(new Promise(() => {}));

        const response = await post(url, { email: unverifiedEmail });

        expect(response.statusCode).toBe(200);
        expect(mail.send).toHaveBeenCalledTimes(1);
      },
    );

    it('should answer login the same way for an unknown user and a wrong password', async () => {
      const unknownUser = await post('/login', {
        username: 'nobody',
        password: admin.password,
      });
      const wrongPassword = await post('/login', {
        username: admin.username,
        password: 'wrong-password',
      });

      expect(unknownUser.statusCode).toBe(401);
      expect(wrongPassword.statusCode).toBe(401);
      expect(unknownUser.json()).toStrictEqual(wrongPassword.json());
      expect(unknownUser.json().message).toBe('Invalid credentials');
    });

    it.each(['/users/email-verify', '/tokens/password-reset'])(
      'should answer %s the same way for an unknown email and a wrong code',
      async (url) => {
        await post(
          url === '/users/email-verify' ? '/codes/email-verify' : '/codes/password-reset',
          { email: unverifiedEmail },
        );
        const unknownEmail = await post(url, {
          email: 'nobody@mail.com',
          code: CODE,
        });
        const wrongCode = await post(url, {
          email: unverifiedEmail,
          code: 'ZZZ999',
        });

        expect(unknownEmail.statusCode).toBe(401);
        expect(wrongCode.statusCode).toBe(401);
        expect(unknownEmail.json()).toStrictEqual(wrongCode.json());
        expect(unknownEmail.json().message).toBe('Invalid credentials');
      },
    );
  });

  describe('security codes', () => {
    it('should accept a code only once', async () => {
      await post('/codes/email-verify', { email: unverifiedEmail });
      const payload = { email: unverifiedEmail, code: CODE };

      expect((await post('/users/email-verify', payload)).statusCode).toBe(200);
      expect((await post('/users/email-verify', payload)).statusCode).toBe(401);
    });

    it('should not accept an email verification code to reset the password', async () => {
      await post('/codes/email-verify', { email: unverifiedEmail });

      const response = await post('/tokens/password-reset', {
        email: unverifiedEmail,
        code: CODE,
      });
      expect(response.statusCode).toBe(401);
    });
  });

  describe('sessions', () => {
    it('should set the refresh token in a restricted cookie', async () => {
      const response = await post('/login', {
        username: admin.username,
        password: admin.password,
      });

      expect(response.json()).toStrictEqual({ token: expect.any(String) });
      expect(refreshCookie(response)).toMatchObject({
        httpOnly: true,
        secure: true,
        sameSite: 'Strict',
        path: '/tokens/refresh',
      });
    });

    it('should revoke every session when a refresh token is reused', async () => {
      const first = await login();

      const rotated = await refresh(first.refreshToken);
      expect(rotated.statusCode).toBe(200);
      const newToken = rotated.json().token as string;
      expect((await getMe(newToken)).statusCode).toBe(200);

      expect((await refresh(first.refreshToken)).statusCode).toBe(401);
      expect((await getMe(newToken)).statusCode).toBe(401);
      expect((await refresh(refreshCookie(rotated)!.value)).statusCode).toBe(401);
    });

    it('should revoke the access and refresh tokens of the session on logout', async () => {
      const session = await login();
      const other = await login();

      expect((await post('/logout', undefined, session.token)).statusCode).toBe(200);

      expect((await getMe(session.token)).statusCode).toBe(401);
      expect((await getMe(other.token)).statusCode).toBe(200);
      // Usar o refresh token revogado conta como reuso e derruba as outras sessões.
      expect((await refresh(session.refreshToken)).statusCode).toBe(401);
    });

    it('should revoke every session on logout from all devices', async () => {
      const session = await login();
      const other = await login();

      const response = await post('/logout-all-devices', undefined, session.token);
      expect(response.statusCode).toBe(200);

      expect((await getMe(other.token)).statusCode).toBe(401);
      expect((await refresh(other.refreshToken)).statusCode).toBe(401);
    });
  });

  describe('password reset', () => {
    it('should revoke every session, including the reset token, after the password changes', async () => {
      const session = await login();
      const resetToken = await passwordResetToken();
      const payload = { password: 'NewPassword123$' };

      expect((await post('/users/password-reset', payload, resetToken)).statusCode).toBe(200);

      expect((await getMe(session.token)).statusCode).toBe(401);
      expect((await refresh(session.refreshToken)).statusCode).toBe(401);
      expect((await post('/users/password-reset', payload, resetToken)).statusCode).toBe(401);
    });

    it('should not accept an access token to reset the password', async () => {
      const { token } = await login();

      const response = await post('/users/password-reset', { password: 'NewPassword123$' }, token);
      expect(response.statusCode).toBe(401);
    });

    it('should not accept a password reset token on private routes', async () => {
      const resetToken = await passwordResetToken();

      expect((await getMe(resetToken)).statusCode).toBe(401);
    });
  });

  describe('authorization', () => {
    it("should not let a user update or delete another user's account", async () => {
      const { token } = await login();
      const otherUser = await userRepository.findByUsername('user');
      expect(otherUser).not.toBeNull();
      const headers = { authorization: `Bearer ${token}` };

      const update = await server.inject({
        method: 'PUT',
        url: `/users/${otherUser!.id}`,
        payload: { name: 'Changed Name' },
        headers,
      });
      const remove = await server.inject({
        method: 'DELETE',
        url: `/users/${otherUser!.id}`,
        headers,
      });

      expect(update.statusCode).toBe(403);
      expect(remove.statusCode).toBe(403);
      expect(await userRepository.findById(otherUser!.id)).toMatchObject({
        name: otherUser!.name,
      });
    });

    it('should require authentication on private routes', async () => {
      const response = await server.inject({ method: 'GET', url: '/me' });
      expect(response.statusCode).toBe(401);
    });
  });
});
