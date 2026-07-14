import { Exception } from '#/Exception.js';
import { Password } from '#domain/value-objects/Password.js';
import { TokenRepositoryFake } from '#infra/database/repositories/fake/TokenRepositoryFake.js';
import { UserRepositoryFake } from '#infra/database/repositories/fake/UserRepositoryFake.js';
import { BcryptHasher } from '#infra/services/BcryptHasher.js';
import { UserChangePasswordUseCase } from './UserChangePasswordUseCase.js';

describe('UserChangePasswordUseCase', () => {
  it('should be able to change the user password', async () => {
    const userRepository = new UserRepositoryFake();
    const tokenRepository = new TokenRepositoryFake();
    const passwordHasher = new BcryptHasher();
    const userChangePasswordUseCase = new UserChangePasswordUseCase(
      userRepository,
      tokenRepository,
      passwordHasher,
    );
    const user = await userRepository.findByUsername('user');
    expect(
      userChangePasswordUseCase.execute(user!.id, new Password('NewPass123$')),
    ).toBeDefined();
    expect(() => {
      userChangePasswordUseCase.execute(user!.id, new Password('NewPass123'));
    }).toThrow(Exception);
  });
});
