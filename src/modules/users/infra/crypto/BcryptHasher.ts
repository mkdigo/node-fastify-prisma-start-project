import bcrypt from 'bcrypt';
import { IPasswordHasher } from '#modules/users/application/ports/IPasswordHasher.js';

export class BcryptHasher implements IPasswordHasher {
  private SALT_ROUNDS = 10;

  public async hashPassword(password: string): Promise<string> {
    try {
      const salt = await bcrypt.genSalt(this.SALT_ROUNDS);
      const hash = await bcrypt.hash(password, salt);
      return hash;
    } catch (error) {
      throw new Error('Error processing password hash.', { cause: error });
    }
  }

  public async comparePassword(
    password: string,
    hash: string,
  ): Promise<boolean> {
    try {
      return await bcrypt.compare(password, hash);
    } catch (error) {
      return false;
    }
  }
}
