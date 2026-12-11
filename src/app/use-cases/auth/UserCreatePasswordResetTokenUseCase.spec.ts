import { ServiceFactory } from '#infra/factories/ServiceFactory.js';
import { UserRepositoryFake } from '#infra/database/repositories/fake/UserRepositoryFake.js';
import { CodeRepositoryFake } from '#infra/database/repositories/fake/CodeRepositoryFake.js';
import { TokenManagerFactory } from '#infra/factories/TokenManagerFactory.js';
import { Email } from '#domain/value-objects/Email.js';
import { TokenRepositoryFake } from '#infra/database/repositories/fake/TokenRepositoryFake.js';
import { Exception } from '#/Exception.js';
import { UserCreatePasswordResetTokenUseCase } from './UserCreatePasswordResetTokenUseCase.js';

describe('UserCreatePasswordResetTokenUseCase', () => {
  const codeHasher = ServiceFactory.getCodeHasher();

  it('should be able to create a password reset token', async () => {
    const userRepository = new UserRepositoryFake();
    const codeRepository = new CodeRepositoryFake();
    const tokenRepository = new TokenRepositoryFake();
    const tokenManager = TokenManagerFactory.get();
    const email = new Email('admin@admin.com');
    const user = await userRepository.findByEmail(email);
    await codeRepository.create({
      code: codeHasher.hash('ABCDEF'),
      type: 'password_reset',
      user_id: user!.id,
    });
    const userCreatePasswordResetTokenUseCase =
      new UserCreatePasswordResetTokenUseCase(
        userRepository,
        codeRepository,
        tokenRepository,
        tokenManager,
        codeHasher,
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
      code: codeHasher.hash('ABCDEF'),
      type: 'password_reset',
      user_id: user!.id,
    });
    const userCreatePasswordResetTokenUseCase =
      new UserCreatePasswordResetTokenUseCase(
        userRepository,
        codeRepository,
        tokenRepository,
        tokenManager,
        codeHasher,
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
      code: codeHasher.hash('ABCDEF'),
      type: 'password_reset',
      user_id: user!.id,
    });
    const userCreatePasswordResetTokenUseCase =
      new UserCreatePasswordResetTokenUseCase(
        userRepository,
        codeRepository,
        tokenRepository,
        tokenManager,
        codeHasher,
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

  it('should only return the token after it is stored and the code is deleted', async () => {
    const userRepository = new UserRepositoryFake();
    const codeRepository = new CodeRepositoryFake();
    const tokenRepository = new TokenRepositoryFake();
    const tokenManager = TokenManagerFactory.get();
    const email = new Email('admin@admin.com');
    const user = await userRepository.findByEmail(email);
    const code = await codeRepository.create({
      code: codeHasher.hash('ABCDEF'),
      type: 'password_reset',
      user_id: user!.id,
    });
    const useCase = new UserCreatePasswordResetTokenUseCase(
      userRepository,
      codeRepository,
      tokenRepository,
      tokenManager,
        codeHasher,
    );

    const { token } = await useCase.execute({ code: 'ABCDEF', email });

    const { id } = tokenManager.verify(token);
    expect(await tokenRepository.findById(id)).not.toBeNull();
    expect(await codeRepository.findById(code.id)).toBeNull();
  });

  it('should reject, instead of returning the token, when storing the token fails', async () => {
    const userRepository = new UserRepositoryFake();
    const codeRepository = new CodeRepositoryFake();
    const tokenRepository = new TokenRepositoryFake();
    const tokenManager = TokenManagerFactory.get();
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
      userRepository,
      codeRepository,
      tokenRepository,
      tokenManager,
        codeHasher,
    );

    await expect(
      useCase.execute({ code: 'ABCDEF', email }),
    ).rejects.toThrow('database unavailable');
  });
});
