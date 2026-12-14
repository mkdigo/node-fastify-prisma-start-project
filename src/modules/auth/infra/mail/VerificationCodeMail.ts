import { resolve, dirname } from 'node:path';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'node:url';
import { Logger } from '#shared/infra/logging/Logger.js';
import { IMail } from '#shared/application/ports/IMail.js';
import {
  IVerificationCodeSender,
  TVerificationCodeMessage,
} from '#modules/auth/application/ports/IVerificationCodeSender.js';

export class VerificationCodeMail implements IVerificationCodeSender {
  constructor(
    private readonly mail: IMail,
    private readonly logger: Pick<Logger, 'error'> = new Logger(),
  ) {}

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
   * Erros (leitura do template, envio) não são tratados aqui: seguem para o
   * HttpErrorHandler, que registra o erro completo no log e responde ao
   * cliente com uma mensagem genérica.
   */
  public async send({ email, code, subject }: TVerificationCodeMessage): Promise<void> {
    const __filename = fileURLToPath(import.meta.url);
    const __dirname = dirname(__filename);
    const file = readFileSync(
      resolve(__dirname, './templates/verificationCodeEmail.html'),
    );
    const html = file
      .toString()
      .replaceAll('--code--', code)
      .replace('--subject--', subject);

    await this.mail.send({
      to: [email],
      subject,
      html,
    });
  }
}
