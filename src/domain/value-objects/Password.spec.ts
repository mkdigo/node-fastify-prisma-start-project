import { ValidationError } from '#shared/domain/errors/AppError.js';
import { Password } from './Password.js';

describe('Password Object Value', () => {
  it('should be able to instance a password', () => {
    const rawPassword = 'Password123$';
    const password = new Password(rawPassword);
    expect(password.value).toBe(rawPassword);
  });

  it('should accept up to 72 bytes, not characters', () => {
    const base = 'Aa1$';
    expect(new Password(base + 'a'.repeat(68)).value).toHaveLength(72);
    // "é" ocupa 2 bytes: 4 + 34 * 2 = 72.
    expect(() => new Password(base + 'é'.repeat(34))).not.toThrow();
  });

  it('should not accept a password longer than 72 bytes', () => {
    expect(() => new Password('Aa1$' + 'a'.repeat(69))).toThrow(
      expect.objectContaining({
        errors: { password: ['It must have at most 72 bytes.'] },
      }),
    );
    expect(() => new Password('Aa1$' + 'é'.repeat(35))).toThrow(
      expect.objectContaining({
        errors: { password: ['It must have at most 72 bytes.'] },
      }),
    );
  });

  it('should throw an error', () => {
    const rawPassword = '123';
    expect.assertions(2);
    try {
      new Password(rawPassword);
    } catch (error: any) {
      expect(error).toBeInstanceOf(ValidationError);
      expect(error.errors).toStrictEqual({
        password: [
          'It must have at least 8 characters.',
          'It must have at least one uppercase character.',
          'It must have at least one lowercase character.',
          'It must have at least one special character.',
        ],
      });
    }
  });
});
