import { Exception } from '#/Exception.js';

export class Password {
  public static readonly MIN_LENGTH = 8;
  // O bcrypt ignora o que passa de 72 bytes: uma senha maior valeria só pelo
  // começo, sem o usuário saber.
  public static readonly MAX_BYTES = 72;

  private errors: string[] = [];

  constructor(readonly value: string) {
    if (!this.isValid()) {
      throw new Exception({
        code: 400,
        message: 'Invalid password format.',
        errors: { password: this.errors },
      });
    }
  }

  private isValid(): boolean {
    if (this.value.length < Password.MIN_LENGTH)
      this.errors.push(
        `It must have at least ${Password.MIN_LENGTH} characters.`,
      );
    if (Buffer.byteLength(this.value, 'utf8') > Password.MAX_BYTES)
      this.errors.push(`It must have at most ${Password.MAX_BYTES} bytes.`);
    if (!/[A-Z]/.test(this.value))
      this.errors.push('It must have at least one uppercase character.');
    if (!/[a-z]/.test(this.value))
      this.errors.push('It must have at least one lowercase character.');
    if (!/[0-9]/.test(this.value))
      this.errors.push('It must have at least one number.');
    if (!/[!@#$%^&*(),.?":{}|<>_\+-]/.test(this.value))
      this.errors.push('It must have at least one special character.');

    return this.errors.length === 0;
  }
}
