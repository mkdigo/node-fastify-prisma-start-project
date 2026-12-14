import { IPasswordHasher } from '#modules/users/application/ports/IPasswordHasher.js';
import { ICodeHasher } from '#modules/auth/application/ports/ICodeHasher.js';
import { IRandomCode } from '#modules/auth/application/ports/IRandomCode.js';
import { IMail } from '#shared/application/ports/IMail.js';
import { ITokenManager } from '#modules/auth/application/ports/ITokenManager.js';
import { BcryptHasher } from '#modules/users/infra/crypto/BcryptHasher.js';
import { HmacCodeHasher } from '#modules/auth/infra/crypto/HmacCodeHasher.js';
import { RandomCode } from '#modules/auth/infra/crypto/RandomCode.js';
import { Nodemailer } from '#shared/infra/mail/Nodemailer.js';
import { JWTTokenManager } from '#modules/auth/infra/jwt/JWTTokenManager.js';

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
