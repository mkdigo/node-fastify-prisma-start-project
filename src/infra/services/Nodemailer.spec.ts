import { Nodemailer } from './Nodemailer.js';
import { Email } from '#/domain/value-objects/Email.js';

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

  it('should be able to send an email', async () => {
    try {
      const mail = new Nodemailer();
      await mail.send({
        to: [new Email('user1@mail.com'), new Email('user2@mail.com')],
        subject: 'Testing',
        text: 'Testing 123',
      });
      expect(true).toBe(true);
    } catch (e) {
      expect(true).toBe(false);
    }
  });
});
