import * as fs from 'fs/promises';
import * as path from 'path';
import { Exception } from './Exception.js';

export type LogLevel = 'INFO' | 'WARN' | 'ERROR' | 'DEBUG';

export class Logger {
  private logDirectory: string;

  /**
   * @param customPath Caminho opcional para a pasta de logs. O padrão é uma pasta "logs" na raiz do projeto.
   */
  constructor(customPath?: string) {
    this.logDirectory = customPath || path.join(process.cwd(), 'logs');
  }

  /**
   * Garante que o diretório de logs exista antes de tentar escrever
   */
  private async ensureDirectoryExists(): Promise<void> {
    try {
      await fs.mkdir(this.logDirectory, { recursive: true });
    } catch (error) {
      console.error('Falha ao criar o diretório de logs:', error);
    }
  }

  /**
   * Formata a data atual no padrão legível: YYYY-MM-DD HH:mm:ss
   */
  private getTimestamp(): string {
    const now = new Date();
    return now.toISOString().replace('T', ' ').substring(0, 19);
  }

  /**
   * Obtém o nome do arquivo de log baseado na data atual (um arquivo por dia)
   */
  private getLogFileName(): string {
    const today = new Date().toISOString().split('T')[0]; // Formato: YYYY-MM-DD
    return path.join(this.logDirectory, `${today}.log`);
  }

  /**
   * Obtém a mensagem de error
   */
  private getErrorMessage(error: any): string {
    if (error instanceof Error) {
      return `${error.message}\nStack: ${error.stack}`;
    }

    if (error instanceof Exception) {
      return error.message;
    }

    if (typeof error === 'object') {
      return `${JSON.stringify(error)}`;
    }

    if (typeof error === 'string') {
      return error;
    }

    return 'Something went wrong.';
  }

  /**
   * Método principal de escrita
   */
  private async write(level: LogLevel, message: string): Promise<void> {
    await this.ensureDirectoryExists();

    const timestamp = this.getTimestamp();
    const logFilePath = this.getLogFileName();

    // Formato da linha: [2026-07-13 23:15:30] [INFO] Sua mensagem aqui
    const logLine = `[${timestamp}] [${level}] ${message}\n`;

    try {
      // Abre o arquivo e adiciona a linha no final (append). Cria o arquivo se não existir.
      await fs.appendFile(logFilePath, logLine, 'utf-8');

      // Também exibe no console para facilitar o desenvolvimento local
      if (level === 'ERROR') {
        console.error(logLine.trim());
      } else {
        console.log(logLine.trim());
      }
    } catch (error) {
      console.error('Erro ao escrever no arquivo de log:', error);
    }
  }

  // Atalhos amigáveis para cada nível de log

  public async info(message: string): Promise<void> {
    await this.write('INFO', message);
  }

  public async warn(message: string): Promise<void> {
    await this.write('WARN', message);
  }

  public async error(
    error: any,
    context?: { ip?: string; userId?: string; endpoint?: string },
  ): Promise<void> {
    const message = this.getErrorMessage(error);

    const meta = context
      ? `[IP: ${context.ip || 'N/A'}] [User: ${context.userId || 'N/A'}] [Endpoint: ${context.endpoint}]`
      : '';
    await this.write('ERROR', `${meta} ${message}`);
  }

  public async debug(message: string): Promise<void> {
    await this.write('DEBUG', message);
  }
}
