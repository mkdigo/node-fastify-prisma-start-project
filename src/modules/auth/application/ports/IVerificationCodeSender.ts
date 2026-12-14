import { Email } from '#shared/domain/value-objects/Email.js';

export type TVerificationCodeMessage = {
  email: Email;
  code: string;
  subject: string;
};

export interface IVerificationCodeSender {
  send(message: TVerificationCodeMessage): Promise<void>;
  /** Não espera o envio; uma falha só vai para o log. */
  sendInBackground(message: TVerificationCodeMessage): void;
}
