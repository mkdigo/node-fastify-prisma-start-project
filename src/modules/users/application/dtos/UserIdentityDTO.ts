import { Email } from '#shared/domain/value-objects/Email.js';

/** O que outros módulos sabem de um usuário: sem perfil e sem o hash da senha. */
export type UserIdentityDTO = {
  id: string;
  email: Email;
  emailVerified: boolean;
};
