import { IMail, TMailSend } from '#shared/application/ports/IMail.js';

export class MailFake implements IMail {
  public sent: TMailSend[] = [];

  async send(input: TMailSend): Promise<void> {
    this.sent.push(input);
  }
}
