import { Cellphone } from '#modules/users/domain/value-objects/Cellphone.js';
import { Email } from '#shared/domain/value-objects/Email.js';
import { Zipcode } from '#modules/users/domain/value-objects/Zipcode.js';
import { UserCreateUseCase } from './UserCreateUseCase.js';
import { UserRepositoryFake } from '#tests/fakes/UserRepositoryFake.js';
import { User } from '#modules/users/domain/entities/User.js';
import { BcryptHasher } from '#modules/users/infra/crypto/BcryptHasher.js';
import { Password } from '#modules/users/domain/value-objects/Password.js';

describe('UserCreateUseCase', () => {
  const input = {
    name: 'User Test',
    email: new Email('userteste@mail.com'),
    cellphone: new Cellphone('(11) 91234-1234'),
    zipcode: new Zipcode('12345-123'),
    state: 'State',
    city: 'City',
    district: 'Center',
    address: 'Address',
    username: 'usertest',
    password: new Password('Password123$'),
  };
  const userRepository = new UserRepositoryFake();
  const passwordHasher = new BcryptHasher();
  const userCreateUseCase = new UserCreateUseCase(
    userRepository,
    passwordHasher,
  );

  it('should be able to create a new user', async () => {
    const { password, ...data } = input;
    const newUser = await userCreateUseCase.execute(input);
    expect(newUser).toBeInstanceOf(User);
    expect(newUser).toMatchObject(data);
    expect(newUser.password).not.toBe(password.value);
    await expect(
      passwordHasher.comparePassword(password.value, newUser.password),
    ).resolves.toBe(true);
  });

  it('should not be able to create a new user when the email has already been taken.', async () => {
    await expect(
      userCreateUseCase.execute({ ...input, username: 'usertest2' }),
    ).rejects.toMatchObject({
      name: 'ConflictError',
      message: 'This email has already been taken.',
    });
  });

  it('should not be able to create a new user when the username has already been taken.', async () => {
    await expect(
      userCreateUseCase.execute({
        ...input,
        email: new Email('usertest2@mail.com'),
      }),
    ).rejects.toMatchObject({
      name: 'ConflictError',
      message: 'This username has already been taken.',
    });
  });
});
