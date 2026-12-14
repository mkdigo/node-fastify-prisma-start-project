import { RandomCode } from '#modules/auth/infra/crypto/RandomCode.js';
import { HmacCodeHasher } from '#modules/auth/infra/crypto/HmacCodeHasher.js';
import { SecurityCodeRepositoryFake } from '#tests/fakes/SecurityCodeRepositoryFake.js';
import { UserCreateSecurityCodeUseCase } from './UserCreateSecurityCodeUseCase.js';
import { UserRepositoryFake } from '#tests/fakes/UserRepositoryFake.js';
import { Email } from '#shared/domain/value-objects/Email.js';
import { UsersApi } from '#modules/users/index.js';
import { FakeRepositories } from '#tests/fakes/FakeRepositories.js';
import { TestServices } from '#tests/helpers/TestServices.js';
import { env } from '#shared/infra/config/env.js';

describe('UserCreateSecurityCodeUseCase', () => {
  const codeHasher = new HmacCodeHasher(env.APP_SECRET);

  const build = () => {
    const userRepository = new UserRepositoryFake();
    const codeRepository = new SecurityCodeRepositoryFake();
    const useCase = new UserCreateSecurityCodeUseCase(
      new UsersApi(new FakeRepositories({ user: userRepository }), new TestServices()),
      codeRepository,
      new RandomCode(),
      codeHasher,
    );
    return { userRepository, codeRepository, useCase };
  };

  it('should return the plain code and store only its hash', async () => {
    const { codeRepository, useCase } = build();
    const result = await useCase.execute({
      email: new Email('admin@admin.com'),
      type: 'email_verification',
    });

    // Só a identidade do usuário, sem o hash da senha.
    expect(result?.user).toEqual({
      id: expect.any(String),
      email: expect.any(Email),
      emailVerified: expect.any(Boolean),
    });
    expect(result?.code).toMatch(/^[A-Z0-9]{6}$/);

    const stored = await codeRepository.findByUserId(result!.user.id);
    expect(stored?.code).not.toBe(result!.code);
    expect(stored?.code).toBe(codeHasher.hash(result!.code));
    expect(stored?.accepts(codeHasher.hash(result!.code))).toBe(true);
  });

  it('should return null without creating a code when the email does not exist', async () => {
    const { codeRepository, useCase } = build();
    let created = false;
    codeRepository.create = async () => {
      created = true;
      throw new Error('should not be called');
    };
    const result = await useCase.execute({
      email: new Email('naoexiste@mail.com'),
      type: 'password_reset',
    });
    expect(result).toBeNull();
    expect(created).toBe(false);
  });
});
