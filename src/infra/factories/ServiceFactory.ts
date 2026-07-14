import { IPasswordHasher } from '#domain/services/IPasswordHasher.js';
import { IMail } from '#domain/services/IMail.js';
import { IRandomCode } from '#domain/services/IRandomCode.js';
import { BcryptHasher } from '#infra/services/BcryptHasher.js';
import { Nodemailer } from '#infra/services/Nodemailer.js';
import { RandomCode } from '#infra/services/RandomCode.js';
import { Factory } from './Factory.js';

export class ServiceFactory extends Factory {
  public static getPasswordHasher(): IPasswordHasher {
    return this.make('passwordHasher', BcryptHasher);
  }

  public static getMail(): IMail {
    return this.make('mail', Nodemailer);
  }

  public static getRancomCode(): IRandomCode {
    return this.make('randomCode', RandomCode);
  }
}
