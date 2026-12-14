import { randomUUID } from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '#shared/infra/config/env.js';
import { JWTTokenManager } from '#modules/auth/infra/jwt/JWTTokenManager.js';
import { TokenRepositoryFake } from '#tests/fakes/TokenRepositoryFake.js';
import { SessionTokenIssuer } from '#modules/auth/application/services/SessionTokenIssuer.js';
import { AuthMiddleware } from './AuthMiddleware.js';
import { TRequest } from '#shared/infra/http/HttpServer.js';

describe('AuthMiddleware', () => {
  const tokenRepository = new TokenRepositoryFake();
  const tokenManager = new JWTTokenManager(env);
  const sessionTokenIssuer = new SessionTokenIssuer(
    tokenManager,
    tokenRepository,
  );
  const authMiddleware = new AuthMiddleware(tokenRepository, tokenManager);

  const requestWith = (token: string) =>
    ({ headers: { authorization: `Bearer ${token}` } }) as TRequest;

  it('should authenticate with an access token', async () => {
    const userId = randomUUID();
    const { token } = await sessionTokenIssuer.issue(userId);
    const request = requestWith(token.content);

    await authMiddleware.defaultLogin(request);

    expect(request.auth?.user.id).toBe(userId);
    expect(request.auth?.sessionId).toBe(
      tokenManager.verify(token.content).sessionId,
    );
  });

  // Só possível com o JWT_SECRET vazado: o id é de um token real, mas o
  // usuário ou a sessão do JWT não são os do registro.
  it.each([
    ['another user', { userId: randomUUID() }],
    ['another session', { sessionId: randomUUID() }],
  ])('should reject a token signed for %s', async (_, change) => {
    const { token } = await sessionTokenIssuer.issue(randomUUID());
    const { id, userId, sessionId } = tokenManager.verify(token.content);
    const forged = jwt.sign(
      { id, userId, sessionId, type: 'access', ...change },
      env.JWT_SECRET,
      {
        algorithm: 'HS256',
        issuer: env.JWT_ISSUER,
        audience: env.JWT_AUDIENCE,
        expiresIn: '1m',
      },
    );

    await expect(
      authMiddleware.defaultLogin(requestWith(forged)),
    ).rejects.toMatchObject({ name: 'AuthenticationError' });
  });

  it.each([
    ['a prefix before the scheme', (token: string) => `xxBearer ${token}`],
    ['text after the token', (token: string) => `Bearer ${token} extra`],
    ['two spaces', (token: string) => `Bearer  ${token}`],
    ['another scheme', (token: string) => `Basic ${token}`],
    ['an empty token', () => 'Bearer '],
    ['no token', () => 'Bearer'],
  ])(
    'should not authenticate an Authorization header with %s',
    async (_, header) => {
      const { token } = await sessionTokenIssuer.issue(randomUUID());
      const request = {
        headers: { authorization: header(token.content) },
      } as TRequest;

      await expect(authMiddleware.defaultLogin(request)).rejects.toMatchObject({
        name: 'AuthenticationError',
      });
      expect(request.auth).toBeUndefined();
    },
  );

  it('should not authenticate without an Authorization header', async () => {
    await expect(
      authMiddleware.defaultLogin({ headers: {} } as TRequest),
    ).rejects.toMatchObject({ name: 'AuthenticationError' });
  });

  it('should not authenticate with a refresh token', async () => {
    const { refreshToken } = await sessionTokenIssuer.issue(randomUUID());

    await expect(
      authMiddleware.defaultLogin(requestWith(refreshToken.content)),
    ).rejects.toMatchObject({ name: 'AuthenticationError' });
  });

  it('should not accept an access token on the password reset route', async () => {
    const { token } = await sessionTokenIssuer.issue(randomUUID());

    await expect(
      authMiddleware.passwordReset(requestWith(token.content)),
    ).rejects.toMatchObject({ name: 'AuthenticationError' });
  });

  it('should not authenticate after the session is logged out', async () => {
    const { token } = await sessionTokenIssuer.issue(randomUUID());
    await tokenRepository.banSession(
      tokenManager.verify(token.content).sessionId,
    );

    await expect(
      authMiddleware.defaultLogin(requestWith(token.content)),
    ).rejects.toMatchObject({ name: 'AuthenticationError' });
  });

  it('should keep other sessions active when one session is logged out', async () => {
    const userId = randomUUID();
    const first = await sessionTokenIssuer.issue(userId);
    const second = await sessionTokenIssuer.issue(userId);
    await tokenRepository.banSession(
      tokenManager.verify(first.token.content).sessionId,
    );

    const request = requestWith(second.token.content);
    await authMiddleware.defaultLogin(request);
    expect(request.auth?.user.id).toBe(userId);
  });
});
