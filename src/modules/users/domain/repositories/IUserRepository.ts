import { User } from '#modules/users/domain/entities/User.js';
import { Cellphone } from '#modules/users/domain/value-objects/Cellphone.js';
import { Email } from '#shared/domain/value-objects/Email.js';
import { Zipcode } from '#modules/users/domain/value-objects/Zipcode.js';

export type TUserCreateInput = {
  name: string;
  email: Email;
  cellphone: Cellphone;
  zipcode: Zipcode;
  state: string;
  district: string;
  city: string;
  address: string;
  username: string;
  passwordHash: string;
};

export type TUserUpdateInput = Omit<TUserCreateInput, 'email' | 'passwordHash'>;

export interface IUserRepository {
  findById(id: string): Promise<User | null>;
  findByUsername(username: string): Promise<User | null>;
  findByEmail(email: Email): Promise<User | null>;
  list(search: string): Promise<User[]>;
  create(input: TUserCreateInput): Promise<User>;
  update(id: string, input: TUserUpdateInput): Promise<User>;
  changePassword(id: string, passwordHash: string): Promise<void>;
  delete(id: string): Promise<void>;
  emailVerify(id: string): Promise<void>;
}
