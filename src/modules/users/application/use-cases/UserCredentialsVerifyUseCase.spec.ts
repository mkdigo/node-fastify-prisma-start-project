import { UserRepositoryFake } from '#tests/fakes/UserRepositoryFake.js';
import { BcryptHasher } from '#modules/users/infra/crypto/BcryptHasher.js';
import { UserCredentialsVerifyUseCase } from './UserCredentialsVerifyUseCase.js';

describe('UserCredentialsVerifyUseCase', () => {
  const userRepository = new UserRepositoryFake();

  it('should return the user when the password matches', async () => {
    const useCase = new UserCredentialsVerifyUseCase(
      userRepository,
      new BcryptHasher(),
    );
    const user = await useCase.execute({ username: 'admin', password: 'admin' });
    expect(user.username).toBe('admin');
  });

  it('should reject a wrong password and an unknown user with the same error', async () => {
    const useCase = new UserCredentialsVerifyUseCase(
      userRepository,
      new BcryptHasher(),
    );
    const expected = { name: 'AuthenticationError', message: 'Invalid credentials' };
    await expect(
      useCase.execute({ username: 'admin', password: '123' }),
    ).rejects.toMatchObject(expected);
    await expect(
      useCase.execute({ username: 'naoexiste', password: 'admin' }),
    ).rejects.toMatchObject(expected);
  });

  it('should compare the password against a real hash even when the user does not exist', async () => {
    const compared: string[] = [];
    const spyHasher = new BcryptHasher();
    const originalCompare = spyHasher.comparePassword.bind(spyHasher);
    spyHasher.comparePassword = async (password, hash) => {
      compared.push(hash);
      return originalCompare(password, hash);
    };
    const useCase = new UserCredentialsVerifyUseCase(userRepository, spyHasher);

    await expect(
      useCase.execute({ username: 'naoexiste', password: 'admin' }),
    ).rejects.toMatchObject({ name: 'AuthenticationError' });

    // Um hash bcrypt de verdade, e não '' (que falharia imediatamente).
    expect(compared).toHaveLength(1);
    expect(compared[0]).toMatch(/^\$2[aby]\$10\$/);
  });
});
