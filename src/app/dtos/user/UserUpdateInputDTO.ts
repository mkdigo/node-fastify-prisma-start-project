import { Cellphone } from '#/domain/value-objects/Cellphone.js';
import { Zipcode } from '#/domain/value-objects/Zipcode.js';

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
