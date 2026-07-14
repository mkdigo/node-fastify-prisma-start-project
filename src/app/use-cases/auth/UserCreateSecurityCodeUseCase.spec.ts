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
    const { code, user } = await userCreateSecurityCodeUseCase.execute({
      email: new Email('admin@admin.com'),
      type: 'email_verification',
    });
    expect(code).toBeInstanceOf(Code);
    expect(user).toBeInstanceOf(User);
  });
});
