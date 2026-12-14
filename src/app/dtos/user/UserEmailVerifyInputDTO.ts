import { Email } from '#shared/domain/value-objects/Email.js';

export type UserEmailVerifyInputDTO = {
  email: Email;
  code: string;
};
