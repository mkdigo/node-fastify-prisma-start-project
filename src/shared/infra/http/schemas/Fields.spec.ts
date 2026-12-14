import { Fields } from './Fields.js';

describe('Fields', () => {
  it('should normalize the email and limit it to 254 characters', () => {
    expect(Fields.email().parse('  Joao@Mail.COM ')).toBe('joao@mail.com');
    expect(Fields.email().safeParse(`${'a'.repeat(250)}@a.com`).success).toBe(
      false,
    );
    expect(Fields.email().safeParse('not-an-email').success).toBe(false);
  });

  it('should limit free text fields', () => {
    expect(Fields.text(200).safeParse('x'.repeat(200)).success).toBe(true);
    expect(Fields.text(200).safeParse('x'.repeat(201)).success).toBe(false);
  });
});
