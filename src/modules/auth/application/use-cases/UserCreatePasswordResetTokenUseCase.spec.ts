import { UsersApi } from '#modules/users/index.js';
import { FakeRepositories } from '#tests/fakes/FakeRepositories.js';
import { TestServices } from '#tests/helpers/TestServices.js';
import { SecurityCodeVerifier } from '#modules/auth/application/services/SecurityCodeVerifier.js';
import { JWTTokenManager } from '#modules/auth/infra/jwt/JWTTokenManager.js';
import { HmacCodeHasher } from '#modules/auth/infra/crypto/HmacCodeHasher.js';
import { UserRepositoryFake } from '#tests/fakes/UserRepositoryFake.js';
import { SecurityCodeRepositoryFake } from '#tests/fakes/SecurityCodeRepositoryFake.js';
import { Email } from '#shared/domain/value-objects/Email.js';
import { TokenRepositoryFake } from '#tests/fakes/TokenRepositoryFake.js';
import { AuthenticationError } from '#shared/domain/errors/AppError.js';
import { UserCreatePasswordResetTokenUseCase } from './UserCreatePasswordResetTokenUseCase.js';
import { env } from '#shared/infra/config/env.js';

describe('UserCreatePasswordResetTokenUseCase', () => {
  const codeHasher = new HmacCodeHasher(env.APP_SECRET);

  it('should be able to create a password reset token', async () => {
    const userRepository = new UserRepositoryFake();
    const codeRepository = new SecurityCodeRepositoryFake();
    const tokenRepository = new TokenRepositoryFake();
    const tokenManager = new JWTTokenManager(env);
    const email = new Email('admin@admin.com');
    const user = await userRepository.findByEmail(email);
    await codeRepository.create({
      code: codeHasher.hash('ABCDEF'),
      type: 'password_reset',
      user_id: user!.id,
    });
    const userCreatePasswordResetTokenUseCase =
      new UserCreatePasswordResetTokenUseCase(
        new UsersApi(new FakeRepositories({ user: userRepository }), new TestServices()),
        new SecurityCodeVerifier(codeRepository, codeHasher),
        tokenRepository,
        tokenManager,
      );
    const { token } = await userCreatePasswordResetTokenUseCase.execute({
      code: 'abCDeF',
      email,
    });
    expect(token).toBeDefined();
  });

  it('should not be able to create a password reset token', async () => {
    const userRepository = new UserRepositoryFake();
    const codeRepository = new SecurityCodeRepositoryFake();
    const tokenRepository = new TokenRepositoryFake();
    const tokenManager = new JWTTokenManager(env);
    const email = new Email('admin@admin.com');
    const user = await userRepository.findByEmail(email);
    const code = await codeRepository.create({
      code: codeHasher.hash('ABCDEF'),
      type: 'password_reset',
      user_id: user!.id,
    });
    const userCreatePasswordResetTokenUseCase =
      new UserCreatePasswordResetTokenUseCase(
        new UsersApi(new FakeRepositories({ user: userRepository }), new TestServices()),
        new SecurityCodeVerifier(codeRepository, codeHasher),
        tokenRepository,
        tokenManager,
      );

    for (let i = 1; i <= 5; i++) {
      try {
        await userCreatePasswordResetTokenUseCase.execute({
          code: 'abCDeE',
          email,
        });
        expect(false).toBe(true);
      } catch (error: any) {
        expect(error).toBeInstanceOf(AuthenticationError);
      }
    }

    const nullCode = await codeRepository.findById(code.id);
    expect(nullCode).toBe(null);
  });

  it('should not exceed the attempts limit with concurrent requests', async () => {
    const userRepository = new UserRepositoryFake();
    const codeRepository = new SecurityCodeRepositoryFake();
    const tokenRepository = new TokenRepositoryFake();
    const tokenManager = new JWTTokenManager(env);
    const email = new Email('admin@admin.com');
    const user = await userRepository.findByEmail(email);
    await codeRepository.create({
      code: codeHasher.hash('ABCDEF'),
      type: 'password_reset',
      user_id: user!.id,
    });
    const userCreatePasswordResetTokenUseCase =
      new UserCreatePasswordResetTokenUseCase(
        new UsersApi(new FakeRepositories({ user: userRepository }), new TestServices()),
        new SecurityCodeVerifier(codeRepository, codeHasher),
        tokenRepository,
        tokenManager,
      );

    const results = await Promise.allSettled(
      Array.from({ length: 20 }, () =>
        userCreatePasswordResetTokenUseCase.execute({ code: 'WRONG1', email }),
      ),
    );
    expect(results.every((result) => result.status === 'rejected')).toBe(true);

    // Limite atingido: nem o código correto é mais aceito.
    await expect(
      userCreatePasswordResetTokenUseCase.execute({ code: 'ABCDEF', email }),
    ).rejects.toMatchObject({ name: 'AuthenticationError' });
  });

  it('should only return the token after it is stored and the code is deleted', async () => {
    const userRepository = new UserRepositoryFake();
    const codeRepository = new SecurityCodeRepositoryFake();
    const tokenRepository = new TokenRepositoryFake();
    const tokenManager = new JWTTokenManager(env);
    const email = new Email('admin@admin.com');
    const user = await userRepository.findByEmail(email);
    const code = await codeRepository.create({
      code: codeHasher.hash('ABCDEF'),
      type: 'password_reset',
      user_id: user!.id,
    });
    const useCase = new UserCreatePasswordResetTokenUseCase(
        new UsersApi(new FakeRepositories({ user: userRepository }), new TestServices()),
        new SecurityCodeVerifier(codeRepository, codeHasher),
        tokenRepository,
        tokenManager,
      );

    const { token } = await useCase.execute({ code: 'ABCDEF', email });

    const { id } = tokenManager.verify(token);
    expect(await tokenRepository.findById(id)).not.toBeNull();
    expect(await codeRepository.findById(code.id)).toBeNull();
  });

  it('should reject, instead of returning the token, when storing the token fails', async () => {
    const userRepository = new UserRepositoryFake();
    const codeRepository = new SecurityCodeRepositoryFake();
    const tokenRepository = new TokenRepositoryFake();
    const tokenManager = new JWTTokenManager(env);
    const email = new Email('admin@admin.com');
    const user = await userRepository.findByEmail(email);
    await codeRepository.create({
      code: codeHasher.hash('ABCDEF'),
      type: 'password_reset',
      user_id: user!.id,
    });
    tokenRepository.create = async () => {
      throw new Error('database unavailable');
    };
    const useCase = new UserCreatePasswordResetTokenUseCase(
        new UsersApi(new FakeRepositories({ user: userRepository }), new TestServices()),
        new SecurityCodeVerifier(codeRepository, codeHasher),
        tokenRepository,
        tokenManager,
      );

    await expect(
      useCase.execute({ code: 'ABCDEF', email }),
    ).rejects.toThrow('database unavailable');
  });
});
