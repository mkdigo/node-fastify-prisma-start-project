type TFieldErrors = Record<string, string[]>;

/**
 * Erros esperados, classificados pelo significado. Quem entrega a resposta
 * (ex.: HttpErrorHandler) decide o status; uma classe que ele não conhece
 * é tratada como erro interno.
 */
export abstract class AppError extends Error {
  constructor(
    message: string,
    readonly errors?: TFieldErrors,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class ValidationError extends AppError {}
export class AuthenticationError extends AppError {}
export class EmailNotVerifiedError extends AppError {}
export class ForbiddenError extends AppError {}
export class NotFoundError extends AppError {}
export class ConflictError extends AppError {}
export class TooManyRequestsError extends AppError {}
