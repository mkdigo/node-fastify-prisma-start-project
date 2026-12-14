import { IRandomCode } from '#modules/auth/application/ports/IRandomCode.js';
import { randomInt } from 'crypto';

export class RandomCode implements IRandomCode {
  public alphanumeric(size: number = 6): string {
    const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';

    for (let i = 0; i < size; i++) {
      code += characters[randomInt(0, characters.length)];
    }

    return code;
  }
}
