import { resolve, dirname } from 'node:path';
import { readFileSync } from 'fs';
import { ServiceFactory } from '../factories/ServiceFactory.js';
import { Email } from '#domain/value-objects/Email.js';
import { fileURLToPath } from 'node:url';
import { Logger } from '#/Logger.js';
import { IMail } from '#domain/services/IMail.js';

type TSendInput = {
  email: Email;
  code: string;
  subject: string;
};

export class VerificationCodeMail {
  constructor(
    private readonly logger: Pick<Logger, 'error'> = new Logger(),
    private readonly mail: IMail = ServiceFactory.getMail(),
  ) {}

  /**
   * Envia sem esperar o SMTP e registra uma eventual falha no log.
   * Usado nos endpoints públicos que recebem um e-mail qualquer: a resposta
   * sai no mesmo tempo e com o mesmo resultado, exista o e-mail ou não.
   */
  public sendInBackground(input: TSendInput): void {
    this.send(input).catch((error) => {
      this.logger.error(error, { endpoint: 'VerificationCodeMail' });
    });
  }

  /**
   * Erros (leitura do template, envio) não são tratados aqui: seguem para o
   * HttpErrorHandler, que registra o erro completo no log e responde ao
   * cliente com uma mensagem genérica.
   */
  public async send({ email, code, subject }: TSendInput): Promise<void> {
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
