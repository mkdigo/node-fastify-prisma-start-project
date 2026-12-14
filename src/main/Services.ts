import { IPasswordHasher } from '#modules/users/application/ports/IPasswordHasher.js';
import { ICodeHasher } from '#domain/services/ICodeHasher.js';
import { IRandomCode } from '#domain/services/IRandomCode.js';
import { IMail } from '#shared/application/ports/IMail.js';
import { ITokenManager } from '#domain/auth/ITokenManager.js';
import { BcryptHasher } from '#modules/users/infra/crypto/BcryptHasher.js';
import { HmacCodeHasher } from '#infra/services/HmacCodeHasher.js';
import { RandomCode } from '#infra/services/RandomCode.js';
import { Nodemailer } from '#shared/infra/mail/Nodemailer.js';
import { JWTTokenManager } from '#infra/auth/JWTTokenManager.js';

export interface IServices {
  readonly passwordHasher: IPasswordHasher;
  readonly codeHasher: ICodeHasher;
  readonly randomCode: IRandomCode;
  readonly tokenManager: ITokenManager;
  readonly mail: IMail;
}

export class Services implements IServices {
  readonly passwordHasher: IPasswordHasher = new BcryptHasher();
  readonly codeHasher: ICodeHasher = new HmacCodeHasher();
  readonly randomCode: IRandomCode = new RandomCode();
  readonly tokenManager: ITokenManager = new JWTTokenManager();
  readonly mail: IMail = new Nodemailer();
}
