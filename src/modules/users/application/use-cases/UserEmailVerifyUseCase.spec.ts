import { RandomCode } from '#modules/auth/infra/crypto/RandomCode.js';
import { HmacCodeHasher } from '#modules/auth/infra/crypto/HmacCodeHasher.js';
import { UserRepositoryFake } from '#tests/fakes/UserRepositoryFake.js';
import { UserEmailVerifyUseCase } from './UserEmailVerifyUseCase.js';
import { SecurityCodeRepositoryFake } from '#tests/fakes/SecurityCodeRepositoryFake.js';
import { TokenRepositoryFake } from '#tests/fakes/TokenRepositoryFake.js';
import { JWTTokenManager } from '#modules/auth/infra/jwt/JWTTokenManager.js';
import { UserCreateSecurityCodeUseCase } from '#modules/auth/application/use-cases/UserCreateSecurityCodeUseCase.js';
import { UsersApi } from '#modules/users/index.js';
import { FakeRepositories } from '#tests/fakes/FakeRepositories.js';
import { TestServices } from '#tests/helpers/TestServices.js';
import { TestApis } from '#tests/helpers/TestApis.js';
import { env } from '#shared/infra/config/env.js';

describe('UserEmailVerifyUseCase', () => {
  const codeHasher = new HmacCodeHasher(env.APP_SECRET);

  it('should be able to verify a email', async () => {
    const userRepository = new UserRepositoryFake();
    const codeRepository = new SecurityCodeRepositoryFake();
    const tokenRepository = new TokenRepositoryFake();
    const tokenManager = new JWTTokenManager(env);
    const randomCode = new RandomCode();
    const user = await userRepository.findByUsername('user');
    if (!user) {
      expect(false).toBe(true);
      return;
    }
    const userCreateSecurityCodeUseCase = new UserCreateSecurityCodeUseCase(
      new UsersApi(new FakeRepositories({ user: userRepository }), new TestServices()),
      codeRepository,
      randomCode,
      codeHasher,
    );
    const { code } = (await userCreateSecurityCodeUseCase.execute({
      email: user.email,
      type: 'email_verification',
    }))!;
    const userEmailVerifyUseCase = new UserEmailVerifyUseCase(
      userRepository,
      new TestApis(
        new FakeRepositories({
          user: userRepository,
          code: codeRepository,
          token: tokenRepository,
        }),
        new TestServices({ tokenManager, codeHasher }),
      ).auth,
    );
    expect(user.email_verified_at).toBe(null);
    const { token, refreshToken } = await userEmailVerifyUseCase.execute({
      email: user.email,
      code,
    });
    const updatedUser = await userRepository.findByUsername('user');
    expect(updatedUser?.email_verified_at).not.toBeNull();
    expect(token).toBeDefined();
    expect(refreshToken).toBeDefined();
  });

  it('should not exceed the attempts limit with concurrent requests', async () => {
    const userRepository = new UserRepositoryFake();
    const codeRepository = new SecurityCodeRepositoryFake();
    const tokenRepository = new TokenRepositoryFake();
    const tokenManager = new JWTTokenManager(env);
    const user = await userRepository.findByUsername('user');
    await codeRepository.create({
      code: codeHasher.hash('ABCDEF'),
      type: 'email_verification',
      user_id: user!.id,
    });
    const userEmailVerifyUseCase = new UserEmailVerifyUseCase(
      userRepository,
      new TestApis(
        new FakeRepositories({
          user: userRepository,
          code: codeRepository,
          token: tokenRepository,
        }),
        new TestServices({ tokenManager, codeHasher }),
      ).auth,
    );

    const results = await Promise.allSettled(
      Array.from({ length: 20 }, () =>
        userEmailVerifyUseCase.execute({ email: user!.email, code: 'WRONG1' }),
      ),
    );
    expect(results.every((result) => result.status === 'rejected')).toBe(true);

    await expect(
      userEmailVerifyUseCase.execute({ email: user!.email, code: 'ABCDEF' }),
    ).rejects.toMatchObject({ name: 'AuthenticationError' });
    const updatedUser = await userRepository.findByUsername('user');
    expect(updatedUser?.email_verified_at).toBeNull();
  });
});
