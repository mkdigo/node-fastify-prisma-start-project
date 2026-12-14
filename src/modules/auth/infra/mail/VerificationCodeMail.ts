import { resolve, dirname } from 'node:path';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'node:url';
import { ILogger } from '#shared/application/ports/ILogger.js';
import { IMail } from '#shared/application/ports/IMail.js';
import {
  IVerificationCodeSender,
  TVerificationCodeMessage,
} from '#modules/auth/application/ports/IVerificationCodeSender.js';

export class VerificationCodeMail implements IVerificationCodeSender {
  private static readonly TEMPLATE_PATH = resolve(
    dirname(fileURLToPath(import.meta.url)),
    './templates/verificationCodeEmail.html',
  );

  /** Lido uma vez, na montagem: sem o arquivo, o servidor não sobe. */
  private readonly template: string;

  constructor(
    private readonly mail: IMail,
    private readonly logger: Pick<ILogger, 'error'>,
  ) {
    this.template = readFileSync(VerificationCodeMail.TEMPLATE_PATH, 'utf-8');
  }

  /**
   * Envia sem esperar o SMTP e registra uma eventual falha no log.
   * Usado nos endpoints públicos que recebem um e-mail qualquer: a resposta
   * sai no mesmo tempo e com o mesmo resultado, exista o e-mail ou não.
   */
  public sendInBackground(input: TVerificationCodeMessage): void {
    this.send(input).catch((error) => {
      this.logger.error(error, { endpoint: 'VerificationCodeMail' });
    });
  }

  /**
   * Erros de envio não são tratados aqui: seguem para o HttpErrorHandler,
   * que registra o erro completo no log e responde ao cliente com uma
   * mensagem genérica.
   */
  public async send({ email, code, subject }: TVerificationCodeMessage): Promise<void> {
    // Hoje só entram o código (gerado pelo servidor) e o assunto (fixo); o
    // escape protege o HTML se um dia entrar um dado do usuário.
    const html = this.template
      .replaceAll('--code--', () => this.escapeHtml(code))
      .replace('--subject--', () => this.escapeHtml(subject));

    await this.mail.send({
      to: [email],
      subject,
      html,
    });
  }

  private escapeHtml(value: string): string {
    return value
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }
}
