import { ILogger, TLogContext } from '#shared/application/ports/ILogger.js';

/** Logger silencioso que guarda as chamadas, para os testes conferirem. */
export class LoggerFake implements ILogger {
  readonly entries: { level: string; value: unknown; context?: TLogContext }[] = [];

  async info(message: string): Promise<void> {
    this.entries.push({ level: 'info', value: message });
  }

  async warn(warning: unknown, context?: TLogContext): Promise<void> {
    this.entries.push({ level: 'warn', value: warning, context });
  }

  async error(error: unknown, context?: TLogContext): Promise<void> {
    this.entries.push({ level: 'error', value: error, context });
  }

  async debug(message: string): Promise<void> {
    this.entries.push({ level: 'debug', value: message });
  }
}
