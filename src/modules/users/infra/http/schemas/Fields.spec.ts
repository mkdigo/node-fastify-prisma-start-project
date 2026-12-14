import { Fields } from './Fields.js';

describe('Fields', () => {
  it('should normalize the email and limit it to 254 characters', () => {
    expect(Fields.email().parse('  Joao@Mail.COM ')).toBe('joao@mail.com');
    expect(Fields.email().safeParse(`${'a'.repeat(250)}@a.com`).success).toBe(
      false,
    );
    expect(Fields.email().safeParse('not-an-email').success).toBe(false);
  });

  it('should normalize the username and limit it to 6-30 characters', () => {
    expect(Fields.username().parse(' AdminUser ')).toBe('adminuser');
    expect(Fields.username().safeParse('abc').success).toBe(false);
    expect(Fields.username().safeParse('a'.repeat(31)).success).toBe(false);
  });

  it('should limit a new password to 72 bytes, not characters', () => {
    expect(Fields.newPassword().safeParse('a'.repeat(72)).success).toBe(true);
    expect(Fields.newPassword().safeParse('a'.repeat(73)).success).toBe(false);
    // 36 caracteres "é" ocupam 72 bytes; 37 ocupam 74.
    expect(Fields.newPassword().safeParse('é'.repeat(36)).success).toBe(true);
    expect(Fields.newPassword().safeParse('é'.repeat(37)).success).toBe(false);
  });

  it('should limit free text fields', () => {
    expect(Fields.text(200).safeParse('x'.repeat(200)).success).toBe(true);
    expect(Fields.text(200).safeParse('x'.repeat(201)).success).toBe(false);
  });
});
