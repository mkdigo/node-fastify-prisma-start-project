import z from 'zod';
import { Password } from '#modules/users/domain/value-objects/Password.js';

/** Campos reutilizados pelos schemas, com limites de tamanho e normalização. */
export class Fields {
  public static email = () =>
    z.string().trim().toLowerCase().max(254).pipe(z.email());

  public static username = () => z.string().trim().toLowerCase().min(6).max(30);

  public static newPassword = () =>
    z
      .string()
      .min(Password.MIN_LENGTH)
      .refine((value) => Buffer.byteLength(value, 'utf8') <= Password.MAX_BYTES, {
        message: `Too big: expected password to have <=${Password.MAX_BYTES} bytes`,
      });

  public static code = () => z.string().trim().max(20);

  public static text = (max: number) => z.string().trim().max(max);
}
