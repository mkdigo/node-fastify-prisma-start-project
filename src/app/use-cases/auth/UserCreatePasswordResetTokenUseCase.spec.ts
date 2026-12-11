import { UserRepositoryFake } from '#infra/database/repositories/fake/UserRepositoryFake.js';
import { CodeRepositoryFake } from '#infra/database/repositories/fake/CodeRepositoryFake.js';
import { TokenManagerFactory } from '#infra/factories/TokenManagerFactory.js';
import { Email } from '#domain/value-objects/Email.js';
import { TokenRepositoryFake } from '#infra/database/repositories/fake/TokenRepositoryFake.js';
import { Exception } from '#/Exception.js';
import { UserCreatePasswordResetTokenUseCase } from './UserCreatePasswordResetTokenUseCase.js';

describe('UserCreatePasswordResetTokenUseCase', () => {
  it('should be able to create a password reset token', async () => {
    const userRepository = new UserRepositoryFake();
    const codeRepository = new CodeRepositoryFake();
    const tokenRepository = new TokenRepositoryFake();
    const tokenManager = TokenManagerFactory.get();
    const email = new Email('admin@admin.com');
    const user = await userRepository.findByEmail(email);
    await codeRepository.create({
      code: 'ABCDEF',
      type: 'password_reset',
      user_id: user!.id,
    });
    const userCreatePasswordResetTokenUseCase =
      new UserCreatePasswordResetTokenUseCase(
        userRepository,
        codeRepository,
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
    const codeRepository = new CodeRepositoryFake();
    const tokenRepository = new TokenRepositoryFake();
    const tokenManager = TokenManagerFactory.get();
    const email = new Email('admin@admin.com');
    const user = await userRepository.findByEmail(email);
    const code = await codeRepository.create({
      code: 'ABCDEF',
      type: 'password_reset',
      user_id: user!.id,
    });
    const userCreatePasswordResetTokenUseCase =
      new UserCreatePasswordResetTokenUseCase(
        userRepository,
        codeRepository,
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
        expect(error).toBeInstanceOf(Exception);
      }
    }

    const nullCode = await codeRepository.findById(code.id);
    expect(nullCode).toBe(null);
  });

  it('should not exceed the attempts limit with concurrent requests', async () => {
    const userRepository = new UserRepositoryFake();
    const codeRepository = new CodeRepositoryFake();
    const tokenRepository = new TokenRepositoryFake();
    const tokenManager = TokenManagerFactory.get();
    const email = new Email('admin@admin.com');
    const user = await userRepository.findByEmail(email);
    await codeRepository.create({
      code: 'ABCDEF',
      type: 'password_reset',
      user_id: user!.id,
    });
    const userCreatePasswordResetTokenUseCase =
      new UserCreatePasswordResetTokenUseCase(
        userRepository,
        codeRepository,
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
    ).rejects.toMatchObject({ code: 401 });
  });
});
