import z from 'zod';

// O bcrypt ignora o que passa de 72 bytes: uma senha maior valeria só pelo
// começo, sem o usuário saber. Bytes, e não caracteres (acentos e emoji
// ocupam mais de 1 byte).
const BCRYPT_MAX_BYTES = 72;

/** Campos reutilizados pelos schemas, com limites de tamanho e normalização. */
export class Fields {
  public static email = () =>
    z.string().trim().toLowerCase().max(254).pipe(z.email());

  public static username = () => z.string().trim().toLowerCase().min(6).max(30);

  public static newPassword = () =>
    z
      .string()
      .min(8)
      .refine((value) => Buffer.byteLength(value, 'utf8') <= BCRYPT_MAX_BYTES, {
        message: `Too big: expected password to have <=${BCRYPT_MAX_BYTES} bytes`,
      });

  public static code = () => z.string().trim().max(20);

  public static text = (max: number) => z.string().trim().max(max);
}
