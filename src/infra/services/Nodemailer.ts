import { env } from '#/env.js';
import { IMail, TMailSend } from '#domain/services/IMail.js';
import { createTransport, Transporter } from 'nodemailer';
import SMTPTransport from 'nodemailer/lib/smtp-transport/index.js';
import { TEnvValidatorOutput } from '#domain/validator/IEnvFileValidator.js';

type TMailConfig = Pick<
  TEnvValidatorOutput,
  'NODE_ENV' | 'MAIL_HOST' | 'MAIL_PORT' | 'MAIL_TLS' | 'MAIL_USER' | 'MAIL_PASS'
>;

export class Nodemailer implements IMail {
  private transporter: Transporter<
    SMTPTransport.SentMessageInfo,
    SMTPTransport.Options
  >;

  constructor() {
    this.transporter = createTransport(Nodemailer.transportOptions(env));
  }

  public static transportOptions(config: TMailConfig): SMTPTransport.Options {
    return {
      host: config.MAIL_HOST,
      port: config.MAIL_PORT,
      // true: TLS desde a conexão (porta 465). false: STARTTLS.
      secure: config.MAIL_TLS,
      // Sem TLS, a senha do SMTP e os códigos trafegariam em texto puro.
      // Liberado só em development, para servidores locais como o Mailpit.
      requireTLS: config.NODE_ENV !== 'development',
      tls: { minVersion: 'TLSv1.2' },
      auth: {
        user: config.MAIL_USER,
        pass: config.MAIL_PASS,
      },
    };
  }

  public verify = async (): Promise<true> => {
    return await this.transporter.verify();
  };

  public send = async ({ to, subject, text, html }: TMailSend) => {
    try {
      await this.transporter.sendMail({
        from: `"Powerlifting Team" <${env.MAIL_FROM}>`,
        to: to.map((email) => email.address).join(', '),
        subject,
        text,
        html,
      });
    } catch (err: any) {
      console.error('Error while sending mail:', err);
    }
  };
}
