import { Exception } from '#/Exception.js';
import { Logger } from '#/Logger.js';
import { TReply, TRequest } from '../HttpServer.js';

type TErrorLogger = Pick<Logger, 'error'>;

/**
 * Converte os erros lançados durante a requisição na resposta HTTP.
 *
 * O erro completo (mensagem e stack) vai sempre para o log. Para o cliente,
 * erros 5xx e erros inesperados (banco, SMTP, bugs) recebem sempre uma
 * mensagem genérica, para não expor detalhes internos da aplicação.
 */
export class HttpErrorHandler {
  private readonly internalErrorMessage = 'Internal server error.';

  constructor(private readonly logger: TErrorLogger = new Logger()) {}

  public handle = (error: any, request: TRequest, reply: TReply) => {
    this.logger.error(error, {
      ip: request.ip,
      userId: request.auth?.user.id,
      endpoint: request.url,
    });

    if (error instanceof Error && (error as any).validation) {
      const errors: Record<string, string[]> = {};

      for (const issue of (error as any).validation) {
        Object.assign(errors, {
          [issue.instancePath.replace('/', '')]: [issue.message],
        });
      }

      return reply.code(400).send({
        message: 'Validation error',
        errors,
      });
    }

    if (error instanceof Exception) {
      if (error.code >= 500) return this.sendInternalError(reply);

      return reply.code(error.code).send({
        message: error.message,
        errors: error.errors,
      });
    }

    if (request.raw.destroyed)
      return reply.code(499).send({ message: 'Client Closed Request' });

    // Erros 4xx do Fastify e dos plugins (JSON inválido, payload grande
    // demais, content-type não suportado etc.) têm mensagens feitas para o
    // cliente e devem manter o status original.
    const statusCode = error?.statusCode;
    if (Number.isInteger(statusCode) && statusCode >= 400 && statusCode < 500)
      return reply.code(statusCode).send({ message: error.message });

    return this.sendInternalError(reply);
  };

  private sendInternalError(reply: TReply) {
    return reply.code(500).send({ message: this.internalErrorMessage });
  }
}
