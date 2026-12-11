import { JWTTokenManager } from '#infra/auth/JWTTokenManager.js';
import { UserRepositoryFake } from '#infra/database/repositories/fake/UserRepositoryFake.js';
import { BcryptHasher } from '#infra/services/BcryptHasher.js';
import { UserAuthenticationUseCase } from './UserAuthenticationUseCase.js';
import { UserRefreshTokenUseCase } from './UserRefreshTokenUseCase.js';
import { TokenRepositoryFake } from '#infra/database/repositories/fake/TokenRepositoryFake.js';

describe('UserRefreshTokenUseCase.spec', () => {
  const userRepository = new UserRepositoryFake();
  const tokenRepository = new TokenRepositoryFake();
  const passwordHasher = new BcryptHasher();
  const tokenManager = new JWTTokenManager();
  const userAuthenticationUseCase = new UserAuthenticationUseCase(
    userRepository,
    tokenRepository,
    passwordHasher,
    tokenManager,
  );
  const userRefreshTokenUseCase = new UserRefreshTokenUseCase(
    userRepository,
    tokenRepository,
    tokenManager,
  );

  it('should be able to refresh a token', async () => {
    const { token, refreshToken } = await userAuthenticationUseCase.execute({
      username: 'admin',
      password: 'admin',
    });
    expect(token).toBeDefined();
    expect(refreshToken).toBeDefined();

    const result = await userRefreshTokenUseCase.execute(refreshToken.content);

    const tokenDecoded = tokenManager.verify(result.token.content);
    const refreshTokenDecoded = tokenManager.verify(
      result.refreshToken.content,
    );
    expect(tokenDecoded.exp - tokenDecoded.iat).toBe(3600);
    expect(refreshTokenDecoded.exp - refreshTokenDecoded.iat).toBe(604800);
  });

  it('should not refresh with a revoked refresh token (logout all devices)', async () => {
    const { refreshToken } = await userAuthenticationUseCase.execute({
      username: 'admin',
      password: 'admin',
    });
    const { userId } = tokenManager.verify(refreshToken.content);
    await tokenRepository.banAll(userId);

    await expect(
      userRefreshTokenUseCase.execute(refreshToken.content),
    ).rejects.toMatchObject({ code: 401 });
  });

  it('should not accept the same refresh token twice and revoke all sessions on reuse', async () => {
    const { refreshToken } = await userAuthenticationUseCase.execute({
      username: 'admin',
      password: 'admin',
    });
    const first = await userRefreshTokenUseCase.execute(refreshToken.content);

    await expect(
      userRefreshTokenUseCase.execute(refreshToken.content),
    ).rejects.toMatchObject({ code: 401 });

    // O reuso revoga a sessão emitida pela rotação anterior.
    const newRefresh = await tokenRepository.findById(first.refreshToken.id);
    expect(newRefresh?.is_banned).toBe(true);
  });

  it('should not refresh with a token that is not stored in the database', async () => {
    const { userId } = tokenManager.verify(
      (
        await userAuthenticationUseCase.execute({
          username: 'admin',
          password: 'admin',
        })
      ).refreshToken.content,
    );
    const forged = tokenManager.create(
      { userId, type: 'default' },
      { expiresIn: '7days' },
    );

    await expect(
      userRefreshTokenUseCase.execute(forged.content),
    ).rejects.toMatchObject({ code: 401 });
  });
});
