import { Email } from '#shared/domain/value-objects/Email.js';

export type UserCreatePasswordResetTokenInputDTO = {
  email: Email;
  code: string;
};
