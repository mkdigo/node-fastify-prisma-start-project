import {
  AppError,
  AuthenticationError,
  ConflictError,
  EmailNotVerifiedError,
  ForbiddenError,
  NotFoundError,
  TooManyRequestsError,
  ValidationError,
} from '#shared/domain/errors/AppError.js';
import { Logger } from '#shared/infra/logging/Logger.js';
import { TReply, TRequest } from '#shared/infra/http/HttpServer.js';

type TErrorLogger = Pick<Logger, 'error' | 'warn'>;

type TResponse = {
  statusCode: number;
  body: { message: string; errors?: Record<string, string[]> };
};

/**
 * Converte os erros lançados durante a requisição na resposta HTTP.
 *
 * Erros 5xx e inesperados vão para o log como ERROR, com a stack, e o
 * cliente recebe uma mensagem genérica. Erros 4xx vão como WARN, numa linha.
 */
export class HttpErrorHandler {
  // Lista fechada: só a classe exata é mapeada. Qualquer outro erro, inclusive
  // uma subclasse nova de AppError, vira 500 com a mensagem genérica.
  private static readonly statusByError = new Map<Function, number>([
    [ValidationError, 400],
    [AuthenticationError, 401],
    [ForbiddenError, 403],
    [NotFoundError, 404],
    [ConflictError, 409],
    [EmailNotVerifiedError, 422],
    [TooManyRequestsError, 429],
  ]);

  private readonly internalError: TResponse = {
    statusCode: 500,
    body: { message: 'Internal server error.' },
  };

  constructor(private readonly logger: TErrorLogger = new Logger()) {}

  public handle = (error: any, request: TRequest, reply: TReply) => {
    const response = this.toResponse(error, request);
    const context = {
      ip: request.ip,
      userId: request.auth?.user.id,
      endpoint: request.url,
    };

    if (response.statusCode >= 500) this.logger.error(error, context);
    else this.logger.warn(error, context);

    return reply.code(response.statusCode).send(response.body);
  };

  private toResponse(error: any, request: TRequest): TResponse {
    if (error instanceof Error && (error as any).validation) {
      const errors: Record<string, string[]> = {};

      for (const issue of (error as any).validation) {
        Object.assign(errors, {
          [issue.instancePath.replace('/', '')]: [issue.message],
        });
      }

      return { statusCode: 400, body: { message: 'Validation error', errors } };
    }

    if (error instanceof AppError) {
      const statusCode = HttpErrorHandler.statusByError.get(error.constructor);
      if (!statusCode) return this.internalError;

      return {
        statusCode,
        body: { message: error.message, errors: error.errors },
      };
    }

    // request.raw.destroyed fica true assim que o corpo é lido, mesmo com o
    // cliente conectado. Só o socket fechado indica que o cliente desistiu.
    if (request.raw.socket?.destroyed)
      return { statusCode: 499, body: { message: 'Client Closed Request' } };

    // Erros 4xx do Fastify e dos plugins (JSON inválido, payload grande
    // demais, content-type não suportado etc.) têm mensagens feitas para o
    // cliente e devem manter o status original.
    const statusCode = error?.statusCode;
    if (Number.isInteger(statusCode) && statusCode >= 400 && statusCode < 500)
      return { statusCode, body: { message: error.message } };

    return this.internalError;
  }
}
