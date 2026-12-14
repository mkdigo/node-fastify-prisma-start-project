import jwt from 'jsonwebtoken';
import { randomUUID } from 'crypto';
import { env } from '#shared/infra/config/env.js';
import { UsersApi } from '#modules/users/index.js';
import { FakeRepositories } from '#tests/fakes/FakeRepositories.js';
import { TestServices } from '#tests/helpers/TestServices.js';
import { JWTTokenManager } from '#modules/auth/infra/jwt/JWTTokenManager.js';
import { UserRepositoryFake } from '#tests/fakes/UserRepositoryFake.js';
import { BcryptHasher } from '#modules/users/infra/crypto/BcryptHasher.js';
import { UserAuthenticationUseCase } from './UserAuthenticationUseCase.js';
import { UserRefreshTokenUseCase } from './UserRefreshTokenUseCase.js';
import { TokenRepositoryFake } from '#tests/fakes/TokenRepositoryFake.js';
import { SessionTokenIssuer } from '#modules/auth/application/services/SessionTokenIssuer.js';

describe('UserRefreshTokenUseCase.spec', () => {
  const userRepository = new UserRepositoryFake();
  const tokenRepository = new TokenRepositoryFake();
  const passwordHasher = new BcryptHasher();
  const tokenManager = new JWTTokenManager(env);
  const sessionTokenIssuer = new SessionTokenIssuer(
    tokenManager,
    tokenRepository,
  );
  const userAuthenticationUseCase = new UserAuthenticationUseCase(
    new UsersApi(new FakeRepositories({ user: userRepository }), new TestServices({ passwordHasher: passwordHasher })),
    sessionTokenIssuer,
  );
  const userRefreshTokenUseCase = new UserRefreshTokenUseCase(
    tokenRepository,
    tokenManager,
    sessionTokenIssuer,
  );

  const login = () =>
    userAuthenticationUseCase.execute({
      username: 'admin',
      password: 'admin',
    });

  it('should be able to refresh a token', async () => {
    const { token, refreshToken } = await login();
    expect(token).toBeDefined();
    expect(refreshToken).toBeDefined();

    const result = await userRefreshTokenUseCase.execute(refreshToken.content);

    const tokenDecoded = tokenManager.verify(result.token.content);
    const refreshTokenDecoded = tokenManager.verify(
      result.refreshToken.content,
    );
    expect(tokenDecoded.exp - tokenDecoded.iat).toBe(3600);
    expect(refreshTokenDecoded.exp - refreshTokenDecoded.iat).toBe(604800);
    expect(tokenDecoded.type).toBe('access');
    expect(refreshTokenDecoded.type).toBe('refresh');
  });

  it('should keep the same session when rotating the refresh token', async () => {
    const { refreshToken } = await login();
    const result = await userRefreshTokenUseCase.execute(refreshToken.content);

    expect(tokenManager.verify(result.refreshToken.content).sessionId).toBe(
      tokenManager.verify(refreshToken.content).sessionId,
    );
  });

  it('should not refresh with an access token', async () => {
    const { token } = await login();

    await expect(
      userRefreshTokenUseCase.execute(token.content),
    ).rejects.toMatchObject({ name: 'AuthenticationError' });
  });

  it('should not refresh with a revoked refresh token (logout all devices)', async () => {
    const { refreshToken } = await login();
    const { userId } = tokenManager.verify(refreshToken.content);
    await tokenRepository.banAll(userId);

    await expect(
      userRefreshTokenUseCase.execute(refreshToken.content),
    ).rejects.toMatchObject({ name: 'AuthenticationError' });
  });

  it('should not refresh after the session is logged out', async () => {
    const { refreshToken } = await login();
    const { sessionId } = tokenManager.verify(refreshToken.content);
    await tokenRepository.banSession(sessionId);

    await expect(
      userRefreshTokenUseCase.execute(refreshToken.content),
    ).rejects.toMatchObject({ name: 'AuthenticationError' });
  });

  it('should not accept the same refresh token twice and revoke all sessions on reuse', async () => {
    const { refreshToken } = await login();
    const first = await userRefreshTokenUseCase.execute(refreshToken.content);

    await expect(
      userRefreshTokenUseCase.execute(refreshToken.content),
    ).rejects.toMatchObject({ name: 'AuthenticationError' });

    // O reuso revoga a sessão emitida pela rotação anterior.
    const newRefresh = await tokenRepository.findById(first.refreshToken.id);
    expect(newRefresh?.is_banned).toBe(true);
  });

  it('should not refresh with a token that is not stored in the database', async () => {
    const { refreshToken } = await login();
    const { userId, sessionId } = tokenManager.verify(refreshToken.content);
    const forged = tokenManager.create(
      { userId, sessionId, type: 'refresh' },
      { expiresIn: '7days' },
    );

    await expect(
      userRefreshTokenUseCase.execute(forged.content),
    ).rejects.toMatchObject({ name: 'AuthenticationError' });
  });

  // Só possível com o JWT_SECRET vazado: o id é de um refresh token real,
  // mas o usuário do JWT é outro.
  it('should not refresh a token signed for another user', async () => {
    const { refreshToken } = await login();
    const { id, sessionId } = tokenManager.verify(refreshToken.content);
    const forged = jwt.sign(
      { id, userId: randomUUID(), sessionId, type: 'refresh' },
      env.JWT_SECRET,
      {
        algorithm: 'HS256',
        issuer: env.JWT_ISSUER,
        audience: env.JWT_AUDIENCE,
        expiresIn: '1m',
      },
    );

    await expect(
      userRefreshTokenUseCase.execute(forged),
    ).rejects.toMatchObject({ name: 'AuthenticationError' });
    // O refresh token verdadeiro não foi consumido.
    const stored = await tokenRepository.findById(id);
    expect(stored?.isRevoked()).toBe(false);
  });
});
