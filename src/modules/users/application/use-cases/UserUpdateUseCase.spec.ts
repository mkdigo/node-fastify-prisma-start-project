import { UserRepositoryFake } from '#tests/fakes/UserRepositoryFake.js';
import { UserUpdateUseCase } from './UserUpdateUseCase.js';
import { Zipcode } from '#modules/users/domain/value-objects/Zipcode.js';
import { Cellphone } from '#modules/users/domain/value-objects/Cellphone.js';
import { Email } from '#shared/domain/value-objects/Email.js';

describe('UserUpdateUseCase', () => {
  const userRepository = new UserRepositoryFake();
  const userUpdateUseCase = new UserUpdateUseCase(userRepository);
  const input = {
    name: 'New Name',
    cellphone: new Cellphone('(00) 90000-0000'),
    zipcode: new Zipcode('00000-000'),
    state: 'New State',
    city: 'New City',
    address: 'New Address',
    username: 'newUsername',
  };

  const findCommonUser = async () => {
    const user = await userRepository.findByEmail(new Email('user@mail.com'));
    expect(user).not.toBeNull();
    return user!;
  };

  it('should be able to update a user', async () => {
    const user = await findCommonUser();

    const updatedUser = await userUpdateUseCase.execute(user.id, input);

    expect(updatedUser).toMatchObject(input);
  });

  it('should not be able to update a user when the username has already been taken.', async () => {
    const user = await findCommonUser();

    await expect(
      userUpdateUseCase.execute(user.id, { ...input, username: 'admin' }),
    ).rejects.toMatchObject({
      name: 'ConflictError',
      message: 'This username has already been taken.',
    });
  });
});
