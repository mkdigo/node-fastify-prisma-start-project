import { ValidationError } from '#shared/domain/errors/AppError.js';
import * as z from 'zod';

export class Validator {
  protected z = z;

  /** Um erro por campo; a mensagem geral vem de quem valida. */
  protected parseError(
    error: z.ZodError,
    message = 'Invalid input',
  ): ValidationError {
    const errors: Record<string, string[]> = {};

    for (const issue of error.issues) {
      Object.assign(errors, { [issue.path[0]]: [issue.message] });
    }

    return new ValidationError(message, errors);
  }
}
