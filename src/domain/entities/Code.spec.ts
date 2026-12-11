import { Code } from './Code.js';

describe('Code', () => {
  const create = () =>
    Code.create({
      code: 'a'.repeat(64),
      type: 'password_reset',
      user_id: 'asdf',
    });

  it('should accept the same hash', () => {
    expect(create().compare('a'.repeat(64))).toBe(true);
  });

  it('should reject a different hash, including one with another length', () => {
    const code = create();
    expect(code.compare('b'.repeat(64))).toBe(false);
    expect(code.compare('a'.repeat(63))).toBe(false);
    expect(code.compare('')).toBe(false);
  });

  it('should reject an expired code even with the right hash', () => {
    const code = create();
    code.expires_in = Math.round(Date.now() / 1000) - 1;
    expect(code.compare('a'.repeat(64))).toBe(false);
  });
});
