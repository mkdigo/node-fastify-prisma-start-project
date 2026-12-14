import { Nodemailer } from '#shared/infra/mail/Nodemailer.js';
import { jest } from '@jest/globals';
import { Email } from '#shared/domain/value-objects/Email.js';
import { IMail, TMailSend } from '#shared/application/ports/IMail.js';
import { VerificationCodeMail } from './VerificationCodeMail.js';
import { env } from '#shared/infra/config/env.js';

const silentLogger = { error: async () => {} };

describe('VerificationCodeMail', () => {
  it('should send the template with the code and subject to the user', async () => {
    const sent: TMailSend[] = [];
    const mail: IMail = {
      send: async (input) => {
        sent.push(input);
      },
    };
    const email = new Email('user@mail.com');

    await new VerificationCodeMail(mail, silentLogger).send({
      email,
      code: 'ABC123',
      subject: 'Verifique seu e-mail',
    });

    expect(sent).toHaveLength(1);
    expect(sent[0].to).toEqual([email]);
    expect(sent[0].subject).toBe('Verifique seu e-mail');
    expect(sent[0].html).toContain('ABC123');
    expect(sent[0].html).toContain('Verifique seu e-mail');
    expect(sent[0].html).not.toContain('--code--');
    expect(sent[0].html).not.toContain('--subject--');
  });

  it('should log a failure when sending in background', async () => {
    const error = new Error('SMTP unavailable');
    const mail: IMail = {
      send: async () => {
        throw error;
      },
    };
    let logged!: () => void;
    const wasLogged = new Promise<void>((resolve) => (logged = resolve));
    const logger = {
      error: jest.fn(async () => {
        logged();
      }),
    };

    new VerificationCodeMail(mail, logger).sendInBackground({
      email: new Email('user@mail.com'),
      code: 'ABC123',
      subject: 'Verifique seu e-mail',
    });
    await wasLogged;

    expect(logger.error).toHaveBeenCalledWith(error, {
      endpoint: 'VerificationCodeMail',
    });
  });

  // Envia pelo SMTP do .env. Só roda com MAIL_INTEGRATION_TEST=true.
  const itSendsRealMail =
    process.env.MAIL_INTEGRATION_TEST === 'true' ? it : it.skip;

  itSendsRealMail('should be able to send email verification code', async () => {
    await new VerificationCodeMail(new Nodemailer(env), silentLogger).send({
      email: new Email('user@mail.com'),
      code: 'ABC123',
      subject: 'Verifique seu e-mail',
    });
  });
});
