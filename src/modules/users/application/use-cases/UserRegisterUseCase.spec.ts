import { Email } from '#shared/domain/value-objects/Email.js';
import { Cellphone } from '#modules/users/domain/value-objects/Cellphone.js';
import { Zipcode } from '#modules/users/domain/value-objects/Zipcode.js';
import { Password } from '#modules/users/domain/value-objects/Password.js';
import { BcryptHasher } from '#modules/users/infra/crypto/BcryptHasher.js';
import { UserRepositoryFake } from '#tests/fakes/UserRepositoryFake.js';
import { UserCreateUseCase } from './UserCreateUseCase.js';
import { UserRegisterUseCase } from './UserRegisterUseCase.js';

describe('UserRegisterUseCase', () => {
  const input = (email: string) => ({
    name: 'New User',
    email: new Email(email),
    cellphone: new Cellphone('(11) 91234-1234'),
    zipcode: new Zipcode('12345-123'),
    state: 'SP',
    city: 'São Paulo',
    district: 'Centro',
    address: 'Rua A, 1',
    username: 'newuser1',
    password: new Password('Password123$'),
  });

  const build = () => {
    const sent: { email: string; type: string }[] = [];
    const auth = {
      sendSecurityCodeInBackground: async (email: Email, type: string) => {
        sent.push({ email: email.address, type });
      },
    };
    const useCase = new UserRegisterUseCase(
      new UserCreateUseCase(new UserRepositoryFake(), new BcryptHasher()),
      auth,
    );
    return { sent, useCase };
  };

  it('should create the user and send the e-mail verification code', async () => {
    const { sent, useCase } = build();
    const user = await useCase.execute(input('new@mail.com'));

    expect(user.isEmailVerified()).toBe(false);
    expect(sent).toEqual([{ email: 'new@mail.com', type: 'email_verification' }]);
  });

  it('should not send a code when the user is not created', async () => {
    const { sent, useCase } = build();
    await expect(useCase.execute(input('admin@admin.com'))).rejects.toMatchObject({
      name: 'ConflictError',
    });
    expect(sent).toEqual([]);
  });
});
