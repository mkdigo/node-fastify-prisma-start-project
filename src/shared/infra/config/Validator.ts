import { ValidationError } from '#shared/domain/errors/AppError.js';
import * as z from 'zod';

export class Validator {
  protected z = z;

  protected parseError(error: z.ZodError): ValidationError {
    const errors: Record<string, string[]> = {};

    for (const issue of error.issues) {
      Object.assign(errors, { [issue.path[0]]: [issue.message] });
    }

    return new ValidationError(
      this.constructor.name === 'EnvFileValidator'
        ? 'EnvFileValidator'
        : 'Invalid input',
      errors,
    );
  }
}
