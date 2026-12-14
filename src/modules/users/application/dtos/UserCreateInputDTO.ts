import { Cellphone } from '#modules/users/domain/value-objects/Cellphone.js';
import { Email } from '#shared/domain/value-objects/Email.js';
import { Password } from '#modules/users/domain/value-objects/Password.js';
import { Zipcode } from '#modules/users/domain/value-objects/Zipcode.js';

export type UserCreateInputDTO = {
  name: string;
  email: Email;
  cellphone: Cellphone;
  zipcode: Zipcode;
  state: string;
  city: string;
  district: string;
  address: string;
  username: string;
  password: Password;
};
