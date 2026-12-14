import { Email } from '#shared/domain/value-objects/Email.js';
import { Cellphone } from '#modules/users/domain/value-objects/Cellphone.js';
import { Zipcode } from '#modules/users/domain/value-objects/Zipcode.js';
import { TUserProfileInput, User } from './User.js';

describe('User', () => {
  const create = () =>
    User.create({
      name: 'Some User',
      email: new Email('user@mail.com'),
      cellphone: new Cellphone('(11) 91234-1234'),
      zipcode: new Zipcode('12345-123'),
      state: 'SP',
      city: 'São Paulo',
      district: 'Centro',
      address: 'Rua A, 1',
      username: 'someuser',
      passwordHash: 'hash',
    });

  it('should start with the e-mail not verified', () => {
    const user = create();
    expect(user.isEmailVerified()).toBe(false);
    expect(new User({ ...user, email_verified_at: new Date() }).isEmailVerified()).toBe(true);
  });

  it('should update only the informed profile fields, in a new instance', () => {
    const user = create();
    const updated = user.updateProfile({ name: 'New Name', city: '' });

    expect(updated).not.toBe(user);
    expect(updated.name).toBe('New Name');
    expect(updated.city).toBe('São Paulo');
    expect(user.name).toBe('Some User');
  });

  it('should not let a profile update change the password, the e-mail or the verification', () => {
    const user = create();
    const input = {
      name: 'New Name',
      password: 'other-hash',
      email: new Email('other@mail.com'),
      email_verified_at: new Date(),
    } as TUserProfileInput;

    const updated = user.updateProfile(input);

    expect(updated.password).toBe('hash');
    expect(updated.email.address).toBe('user@mail.com');
    expect(updated.isEmailVerified()).toBe(false);
  });
});
