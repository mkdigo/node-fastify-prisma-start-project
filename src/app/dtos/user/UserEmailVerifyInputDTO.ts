import { Email } from '#/domain/value-objects/Email.js';

export type UserEmailVerifyInputDTO = {
  email: Email;
  code: string;
};
