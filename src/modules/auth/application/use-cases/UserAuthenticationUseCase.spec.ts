import { UsersApi } from '#modules/users/index.js';
import { FakeRepositories } from '#tests/fakes/FakeRepositories.js';
import { TestServices } from '#tests/helpers/TestServices.js';
import { JWTTokenManager } from '#modules/auth/infra/jwt/JWTTokenManager.js';
import { UserRepositoryFake } from '#tests/fakes/UserRepositoryFake.js';
import { BcryptHasher } from '#modules/users/infra/crypto/BcryptHasher.js';
import { UserAuthenticationUseCase } from './UserAuthenticationUseCase.js';
import { AuthenticationError } from '#shared/domain/errors/AppError.js';
import { TokenRepositoryFake } from '#tests/fakes/TokenRepositoryFake.js';
import { SessionTokenIssuer } from '#modules/auth/application/services/SessionTokenIssuer.js';
import { env } from '#shared/infra/config/env.js';

describe('UserAuthenticationUseCase', () => {
  const userRepository = new UserRepositoryFake();
  const tokenRepository = new TokenRepositoryFake();
  const passwordHasher = new BcryptHasher();
  const tokenManager = new JWTTokenManager(env);
  const userAuthenticationUseCase = new UserAuthenticationUseCase(
    new UsersApi(new FakeRepositories({ user: userRepository }), new TestServices({ passwordHasher: passwordHasher })),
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
      expect(error).toBeInstanceOf(AuthenticationError);
      expect(error.message).toBe('Invalid credentials');
    }
  });

  it('should compare the password against a real hash even when the user does not exist', async () => {
    const compared: string[] = [];
    const spyHasher = new BcryptHasher();
    const originalCompare = spyHasher.comparePassword.bind(spyHasher);
    spyHasher.comparePassword = async (password, hash) => {
      compared.push(hash);
      return originalCompare(password, hash);
    };
    const useCase = new UserAuthenticationUseCase(
    new UsersApi(new FakeRepositories({ user: userRepository }), new TestServices({ passwordHasher: spyHasher })),
    new SessionTokenIssuer(tokenManager, tokenRepository),
    );

    await expect(
      useCase.execute({ username: 'naoexiste', password: 'admin' }),
    ).rejects.toMatchObject({ name: 'AuthenticationError', message: 'Invalid credentials' });

    // Um hash bcrypt de verdade, e não '' (que falharia imediatamente).
    expect(compared).toHaveLength(1);
    expect(compared[0]).toMatch(/^\$2[aby]\$10\$/);
  });
});
