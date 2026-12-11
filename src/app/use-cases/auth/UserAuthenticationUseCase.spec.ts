import { JWTTokenManager } from '#infra/auth/JWTTokenManager.js';
import { UserRepositoryFake } from '#infra/database/repositories/fake/UserRepositoryFake.js';
import { BcryptHasher } from '#infra/services/BcryptHasher.js';
import { UserAuthenticationUseCase } from './UserAuthenticationUseCase.js';
import { Exception } from '#/Exception.js';
import { TokenRepositoryFake } from '#infra/database/repositories/fake/TokenRepositoryFake.js';
import { SessionTokenIssuer } from '#app/services/SessionTokenIssuer.js';

describe('UserAuthenticationUseCase', () => {
  const userRepository = new UserRepositoryFake();
  const tokenRepository = new TokenRepositoryFake();
  const passwordHasher = new BcryptHasher();
  const tokenManager = new JWTTokenManager();
  const userAuthenticationUseCase = new UserAuthenticationUseCase(
    userRepository,
    passwordHasher,
    new SessionTokenIssuer(tokenManager, tokenRepository),
  );

  it('should be able to authenticate a user', async () => {
    const { token, refreshToken } = await userAuthenticationUseCase.execute({
      username: 'admin',
      password: 'admin',
    });
    const tokenDecoded = tokenManager.verify(token.content);
    const refreshTokenDecoded = tokenManager.verify(refreshToken.content);
    expect(tokenDecoded.exp - tokenDecoded.iat).toBe(3600);
    expect(refreshTokenDecoded.exp - refreshTokenDecoded.iat).toBe(604800);
  });

  it('should issue an access and a refresh token in the same session', async () => {
    const { token, refreshToken } = await userAuthenticationUseCase.execute({
      username: 'admin',
      password: 'admin',
    });
    const tokenDecoded = tokenManager.verify(token.content);
    const refreshTokenDecoded = tokenManager.verify(refreshToken.content);
    expect(tokenDecoded.type).toBe('access');
    expect(refreshTokenDecoded.type).toBe('refresh');
    expect(tokenDecoded.sessionId).toBe(refreshTokenDecoded.sessionId);
  });

  it('should start a new session on each login', async () => {
    const first = await userAuthenticationUseCase.execute({
      username: 'admin',
      password: 'admin',
    });
    const second = await userAuthenticationUseCase.execute({
      username: 'admin',
      password: 'admin',
    });
    expect(tokenManager.verify(first.token.content).sessionId).not.toBe(
      tokenManager.verify(second.token.content).sessionId,
    );
  });

  it('should not be able to authenticate a user when the credentials are incorrect', async () => {
    try {
      await userAuthenticationUseCase.execute({
        username: 'admin',
        password: '123',
      });
      expect(false).toBe(true);
    } catch (error: any) {
      expect(error).toBeInstanceOf(Exception);
      expect(error.message).toBe('Invalid credentials');
    }
  });
});
