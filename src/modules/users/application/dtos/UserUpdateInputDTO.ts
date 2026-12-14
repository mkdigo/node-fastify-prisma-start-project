import { Cellphone } from '#modules/users/domain/value-objects/Cellphone.js';
import { Zipcode } from '#modules/users/domain/value-objects/Zipcode.js';

export type UserUpdateInputDTO = {
  name?: string;
  cellphone?: Cellphone;
  zipcode?: Zipcode;
  state?: string;
  city?: string;
  district?: string;
  address?: string;
  username?: string;
};
