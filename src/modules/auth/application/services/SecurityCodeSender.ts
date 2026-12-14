import { TCodeType } from '#modules/auth/domain/entities/SecurityCode.js';
import { IVerificationCodeSender } from '#modules/auth/application/ports/IVerificationCodeSender.js';
import { UserCreateSecurityCodeUseCase } from '#modules/auth/application/use-cases/UserCreateSecurityCodeUseCase.js';
import { Email } from '#shared/domain/value-objects/Email.js';

/** Cria o código de segurança e o envia por e-mail. Não faz nada se o e-mail não existir. */
export class SecurityCodeSender {
  private static readonly SUBJECTS: Record<TCodeType, string> = {
    email_verification: 'Verifique seu e-mail',
    password_reset: 'Alteração de senha',
  };

  constructor(
    private createSecurityCode: UserCreateSecurityCodeUseCase,
    private codeSender: IVerificationCodeSender,
  ) {}

  /** Espera o envio do e-mail. */
  async send(email: Email, type: TCodeType): Promise<void> {
    const result = await this.createSecurityCode.execute({ email, type });
    if (!result) return;
    await this.codeSender.send({
      email: result.user.email,
      code: result.code,
      subject: SecurityCodeSender.SUBJECTS[type],
    });
  }

  /**
   * Não espera o SMTP: para rotas públicas, que respondem igual exista o
   * e-mail ou não.
   */
  async sendInBackground(email: Email, type: TCodeType): Promise<void> {
    const result = await this.createSecurityCode.execute({ email, type });
    if (!result) return;
    this.codeSender.sendInBackground({
      email: result.user.email,
      code: result.code,
      subject: SecurityCodeSender.SUBJECTS[type],
    });
  }
}
