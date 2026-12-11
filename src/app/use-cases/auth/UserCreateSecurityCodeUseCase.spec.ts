import { CodeRepositoryFake } from '#infra/database/repositories/fake/CodeRepositoryFake.js';
import { UserCreateSecurityCodeUseCase } from './UserCreateSecurityCodeUseCase.js';
import { ServiceFactory } from '#infra/factories/ServiceFactory.js';
import { UserRepositoryFake } from '#infra/database/repositories/fake/UserRepositoryFake.js';
import { Code } from '#domain/entities/Code.js';
import { Email } from '#domain/value-objects/Email.js';
import { User } from '#domain/entities/User.js';

describe('UserCreateSecurityCodeUseCase', () => {
  it('should be able to create a password reset code', async () => {
    const userRepository = new UserRepositoryFake();
    const codeRepository = new CodeRepositoryFake();
    const randomCode = ServiceFactory.getRancomCode();
    const userCreateSecurityCodeUseCase = new UserCreateSecurityCodeUseCase(
      userRepository,
      codeRepository,
      randomCode,
    );
    const result = await userCreateSecurityCodeUseCase.execute({
      email: new Email('admin@admin.com'),
      type: 'email_verification',
    });
    expect(result?.code).toBeInstanceOf(Code);
    expect(result?.user).toBeInstanceOf(User);
  });

  it('should return null without creating a code when the email does not exist', async () => {
    const userRepository = new UserRepositoryFake();
    const codeRepository = new CodeRepositoryFake();
    const userCreateSecurityCodeUseCase = new UserCreateSecurityCodeUseCase(
      userRepository,
      codeRepository,
      ServiceFactory.getRancomCode(),
    );
    let created = false;
    codeRepository.create = async () => {
      created = true;
      throw new Error('should not be called');
    };
    const result = await userCreateSecurityCodeUseCase.execute({
      email: new Email('naoexiste@mail.com'),
      type: 'password_reset',
    });
    expect(result).toBeNull();
    expect(created).toBe(false);
  });
});
