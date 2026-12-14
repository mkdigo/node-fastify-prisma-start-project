import { RandomCode } from '#modules/auth/infra/crypto/RandomCode.js';
import { HmacCodeHasher } from '#modules/auth/infra/crypto/HmacCodeHasher.js';
import { UserRepositoryFake } from '#tests/fakes/UserRepositoryFake.js';
import { UserEmailVerifyUseCase } from './UserEmailVerifyUseCase.js';
import { CodeRepositoryFake } from '#tests/fakes/CodeRepositoryFake.js';
import { TokenRepositoryFake } from '#tests/fakes/TokenRepositoryFake.js';
import { JWTTokenManager } from '#modules/auth/infra/jwt/JWTTokenManager.js';
import { UserCreateSecurityCodeUseCase } from '#modules/auth/application/use-cases/UserCreateSecurityCodeUseCase.js';
import { SessionTokenIssuer } from '#modules/auth/application/services/SessionTokenIssuer.js';

describe('UserEmailVerifyUseCase', () => {
  const codeHasher = new HmacCodeHasher();

  it('should be able to verify a email', async () => {
    const userRepository = new UserRepositoryFake();
    const codeRepository = new CodeRepositoryFake();
    const tokenRepository = new TokenRepositoryFake();
    const tokenManager = new JWTTokenManager();
    const randomCode = new RandomCode();
    const user = await userRepository.findByUsername('user');
    if (!user) {
      expect(false).toBe(true);
      return;
    }
    const userCreateSecurityCodeUseCase = new UserCreateSecurityCodeUseCase(
      userRepository,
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
      codeRepository,
      new SessionTokenIssuer(tokenManager, tokenRepository),
      codeHasher,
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
    const codeRepository = new CodeRepositoryFake();
    const tokenRepository = new TokenRepositoryFake();
    const tokenManager = new JWTTokenManager();
    const user = await userRepository.findByUsername('user');
    await codeRepository.create({
      code: codeHasher.hash('ABCDEF'),
      type: 'email_verification',
      user_id: user!.id,
    });
    const userEmailVerifyUseCase = new UserEmailVerifyUseCase(
      userRepository,
      codeRepository,
      new SessionTokenIssuer(tokenManager, tokenRepository),
      codeHasher,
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
