export type TLogContext = { ip?: string; userId?: string; endpoint?: string };

/**
 * Log da aplicação. A implementação escapa os valores vindos do cliente e só
 * grava a stack nos erros.
 */
export interface ILogger {
  info(message: string): Promise<void>;
  /** Uma linha só, sem stack (ex.: erros 4xx). */
  warn(warning: unknown, context?: TLogContext): Promise<void>;
  error(error: unknown, context?: TLogContext): Promise<void>;
  debug(message: string): Promise<void>;
}
