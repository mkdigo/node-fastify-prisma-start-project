import { SecurityCode } from './SecurityCode.js';

describe('SecurityCode', () => {
  const create = (now = new Date()) =>
    SecurityCode.create(
      {
        code: 'a'.repeat(64),
        type: 'password_reset',
        user_id: 'asdf',
      },
      now,
    );

  it('should accept the same hash', () => {
    expect(create().accepts('a'.repeat(64))).toBe(true);
  });

  it('should reject a different hash, including one with another length', () => {
    const code = create();
    expect(code.accepts('b'.repeat(64))).toBe(false);
    expect(code.accepts('a'.repeat(63))).toBe(false);
    expect(code.accepts('')).toBe(false);
  });

  it('should reject an expired code even with the right hash', () => {
    const validityMs = SecurityCode.VALIDITY_MINUTES * 60 * 1000;
    const code = create(new Date(Date.now() - validityMs - 2000));
    expect(code.isExpired()).toBe(true);
    expect(code.accepts('a'.repeat(64))).toBe(false);
  });

  it('should expire after 10 minutes', () => {
    const now = Date.now();
    const code = create(new Date(now));
    expect(code.isExpired(now + 10 * 60 * 1000 - 1000)).toBe(false);
    expect(code.isExpired(now + 10 * 60 * 1000 + 1000)).toBe(true);
  });

  it('should only be used for its own type', () => {
    expect(create().isFor('password_reset')).toBe(true);
    expect(create().isFor('email_verification')).toBe(false);
  });

  it('should tell when a failed attempt reaches the limit', () => {
    const withAttempts = (attempts: number) =>
      new SecurityCode({ ...create(), attempts });
    expect(withAttempts(0).isLastAttempt()).toBe(false);
    expect(withAttempts(SecurityCode.MAX_ATTEMPTS - 2).isLastAttempt()).toBe(false);
    expect(withAttempts(SecurityCode.MAX_ATTEMPTS - 1).isLastAttempt()).toBe(true);
  });
});
