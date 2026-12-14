import { env } from '#shared/infra/config/env.js';
import { Nodemailer } from './Nodemailer.js';
import { Email } from '#shared/domain/value-objects/Email.js';

describe('Nodemailer', () => {
  const config = {
    MAIL_HOST: 'smtp.example.com',
    MAIL_PORT: 587,
    MAIL_TLS: false,
    MAIL_USER: 'user',
    MAIL_PASS: 'pass',
  };

  it.each(['production', 'test'] as const)(
    'should require TLS (STARTTLS) when NODE_ENV is %s',
    (NODE_ENV) => {
      const options = Nodemailer.transportOptions({ ...config, NODE_ENV });
      expect(options.requireTLS).toBe(true);
      expect(options.tls?.minVersion).toBe('TLSv1.2');
    },
  );

  it('should allow a server without TLS only in development', () => {
    const options = Nodemailer.transportOptions({
      ...config,
      NODE_ENV: 'development',
    });
    expect(options.requireTLS).toBe(false);
  });

  it('should propagate the SMTP error', async () => {
    const mail = new Nodemailer(env);
    const error = new Error('SMTP unavailable');
    (mail as any).transporter = {
      sendMail: async () => {
        throw error;
      },
    };

    await expect(
      mail.send({ to: [new Email('user1@mail.com')], subject: 'Testing' }),
    ).rejects.toBe(error);
  });

  it('should send from MAIL_FROM with APP_NAME as the sender name', async () => {
    const mail = new Nodemailer(env);
    const sent: any[] = [];
    (mail as any).transporter = {
      sendMail: async (options: any) => {
        sent.push(options);
      },
    };

    await mail.send({ to: [new Email('user1@mail.com')], subject: 'Testing' });

    expect(sent[0].from).toEqual({ name: env.APP_NAME, address: env.MAIL_FROM });
  });

  // Envia pelo SMTP do .env. Só roda com MAIL_INTEGRATION_TEST=true.
  const itSendsRealMail =
    process.env.MAIL_INTEGRATION_TEST === 'true' ? it : it.skip;

  itSendsRealMail('should be able to send an email', async () => {
    const mail = new Nodemailer(env);
    await mail.send({
      to: [new Email('user1@mail.com'), new Email('user2@mail.com')],
      subject: 'Testing',
      text: 'Testing 123',
    });
  });
});
