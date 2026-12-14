import { UserFields } from './UserFields.js';

describe('UserFields', () => {
  it('should normalize the username and limit it to 6-30 characters', () => {
    expect(UserFields.username().parse(' AdminUser ')).toBe('adminuser');
    expect(UserFields.username().safeParse('abc').success).toBe(false);
    expect(UserFields.username().safeParse('a'.repeat(31)).success).toBe(false);
  });

  it('should limit a new password to 72 bytes, not characters', () => {
    expect(UserFields.newPassword().safeParse('a'.repeat(72)).success).toBe(true);
    expect(UserFields.newPassword().safeParse('a'.repeat(73)).success).toBe(false);
    // 36 caracteres "é" ocupam 72 bytes; 37 ocupam 74.
    expect(UserFields.newPassword().safeParse('é'.repeat(36)).success).toBe(true);
    expect(UserFields.newPassword().safeParse('é'.repeat(37)).success).toBe(false);
  });

  it('should keep the shared fields', () => {
    expect(UserFields.email().parse('  Joao@Mail.COM ')).toBe('joao@mail.com');
  });
});
