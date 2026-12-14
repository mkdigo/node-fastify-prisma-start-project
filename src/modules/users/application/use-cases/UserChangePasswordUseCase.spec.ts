import { ValidationError } from '#shared/domain/errors/AppError.js';
import { Password } from '#modules/users/domain/value-objects/Password.js';
import { TokenRepositoryFake } from '#tests/fakes/TokenRepositoryFake.js';
import { UserRepositoryFake } from '#tests/fakes/UserRepositoryFake.js';
import { BcryptHasher } from '#modules/users/infra/crypto/BcryptHasher.js';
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
    }).toThrow(ValidationError);
  });
});
