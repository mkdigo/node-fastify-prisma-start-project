import z from 'zod';

/** Campos reutilizados pelos schemas, com limites de tamanho e normalização. */
export class Fields {
  public static email = () =>
    z.string().trim().toLowerCase().max(254).pipe(z.email());

  public static code = () => z.string().trim().max(20);

  public static text = (max: number) => z.string().trim().max(max);
}
