import * as fs from 'fs/promises';
import * as path from 'path';
import { ILogger, TLogContext } from '#shared/application/ports/ILogger.js';

export type LogLevel = 'INFO' | 'WARN' | 'ERROR' | 'DEBUG';

/** Um arquivo por dia em logs/, com retenção de RETENTION_DAYS dias. */
export class FileLogger implements ILogger {
  public static readonly RETENTION_DAYS = 30;
  public static readonly WARN_MAX_LENGTH = 500;

  // Última limpeza por diretório: ela roda uma vez por dia.
  private static lastCleanup = new Map<string, string>();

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

  private getToday(): string {
    return new Date().toISOString().split('T')[0]; // Formato: YYYY-MM-DD
  }

  /**
   * Obtém o nome do arquivo de log baseado na data atual (um arquivo por dia)
   */
  private getLogFileName(): string {
    return path.join(this.logDirectory, `${this.getToday()}.log`);
  }

  /** Apaga os arquivos de log mais antigos que RETENTION_DAYS. */
  private async removeExpiredFiles(): Promise<void> {
    const today = this.getToday();
    if (FileLogger.lastCleanup.get(this.logDirectory) === today) return;
    FileLogger.lastCleanup.set(this.logDirectory, today);

    const retentionMs = FileLogger.RETENTION_DAYS * 24 * 60 * 60 * 1000;
    const oldestKept = new Date(Date.now() - retentionMs)
      .toISOString()
      .split('T')[0];

    try {
      const files = await fs.readdir(this.logDirectory);
      for (const file of files) {
        const match = file.match(/^(\d{4}-\d{2}-\d{2})\.log$/);
        if (match && match[1] < oldestKept)
          await fs.unlink(path.join(this.logDirectory, file));
      }
    } catch (error) {
      console.error('Falha ao apagar logs antigos:', error);
    }
  }

  /**
   * Escapa quebras de linha e caracteres de controle: um valor vindo do
   * cliente não pode criar uma linha falsa no log.
   */
  private escape(value: string): string {
    return JSON.stringify(value).slice(1, -1);
  }

  private formatContext(context?: TLogContext): string {
    if (!context) return '';
    const ip = this.escape(context.ip || 'N/A');
    const userId = this.escape(context.userId || 'N/A');
    const endpoint = this.escape(String(context.endpoint));
    return `[IP: ${ip}] [User: ${userId}] [Endpoint: ${endpoint}] `;
  }

  private getMessage(error: any): string {
    if (error instanceof Error) return error.message;
    if (typeof error === 'string') return error;
    if (typeof error === 'object') return JSON.stringify(error);
    return 'Something went wrong.';
  }

  /**
   * Obtém a mensagem de error. A stack vai em linhas próprias, só com os
   * frames ("at ..."), que são gerados pelo servidor.
   */
  private getErrorMessage(error: any): string {
    const message = this.escape(this.getMessage(error));
    if (!(error instanceof Error) || !error.stack) return message;

    const frames = error.stack
      .split('\n')
      .filter((line) => line.trimStart().startsWith('at '))
      .join('\n');
    return `${message}\nStack:\n${frames}`;
  }

  /**
   * Método principal de escrita
   */
  private async write(level: LogLevel, message: string): Promise<void> {
    await this.ensureDirectoryExists();
    await this.removeExpiredFiles();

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
    await this.write('INFO', this.escape(message));
  }

  /** Uma linha só, sem stack e truncada (ex.: erros 4xx). */
  public async warn(warning: any, context?: TLogContext): Promise<void> {
    const line = `${this.formatContext(context)}${this.escape(this.getMessage(warning))}`;
    const truncated =
      line.length > FileLogger.WARN_MAX_LENGTH
        ? `${line.slice(0, FileLogger.WARN_MAX_LENGTH)}...`
        : line;
    await this.write('WARN', truncated);
  }

  public async error(error: any, context?: TLogContext): Promise<void> {
    await this.write(
      'ERROR',
      `${this.formatContext(context)}${this.getErrorMessage(error)}`,
    );
  }

  public async debug(message: string): Promise<void> {
    await this.write('DEBUG', this.escape(message));
  }
}
