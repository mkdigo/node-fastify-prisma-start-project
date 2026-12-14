import z from 'zod';
import { Password } from '#modules/users/domain/value-objects/Password.js';
import { Fields } from '#shared/infra/http/schemas/Fields.js';

/** Campos compartilhados mais os campos com regras de usuário. */
export class UserFields extends Fields {
  public static username = () => z.string().trim().toLowerCase().min(6).max(30);

  public static newPassword = () =>
    z
      .string()
      .min(Password.MIN_LENGTH)
      .refine((value) => Buffer.byteLength(value, 'utf8') <= Password.MAX_BYTES, {
        message: `Too big: expected password to have <=${Password.MAX_BYTES} bytes`,
      });
}
