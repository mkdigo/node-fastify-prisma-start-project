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
});
