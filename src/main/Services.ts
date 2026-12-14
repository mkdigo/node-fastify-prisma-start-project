import { IPasswordHasher } from '#modules/users/application/ports/IPasswordHasher.js';
import { ICodeHasher } from '#modules/auth/application/ports/ICodeHasher.js';
import { IRandomCode } from '#modules/auth/application/ports/IRandomCode.js';
import { IMail } from '#shared/application/ports/IMail.js';
import { ILogger } from '#shared/application/ports/ILogger.js';
import { FileLogger } from '#shared/infra/logging/FileLogger.js';
import { ITokenManager } from '#modules/auth/application/ports/ITokenManager.js';
import { BcryptHasher } from '#modules/users/infra/crypto/BcryptHasher.js';
import { HmacCodeHasher } from '#modules/auth/infra/crypto/HmacCodeHasher.js';
import { RandomCode } from '#modules/auth/infra/crypto/RandomCode.js';
import { Nodemailer } from '#shared/infra/mail/Nodemailer.js';
import { JWTTokenManager } from '#modules/auth/infra/jwt/JWTTokenManager.js';
import type { TEnvValidatorOutput } from '#shared/infra/config/IEnvFileValidator.js';

export interface IServices {
  readonly passwordHasher: IPasswordHasher;
  readonly codeHasher: ICodeHasher;
  readonly randomCode: IRandomCode;
  readonly tokenManager: ITokenManager;
  readonly mail: IMail;
  readonly logger: ILogger;
}

export class Services implements IServices {
  readonly passwordHasher: IPasswordHasher;
  readonly codeHasher: ICodeHasher;
  readonly randomCode: IRandomCode;
  readonly tokenManager: ITokenManager;
  readonly mail: IMail;
  readonly logger: ILogger;

  constructor(config: TEnvValidatorOutput) {
    this.passwordHasher = new BcryptHasher();
    this.codeHasher = new HmacCodeHasher(config.APP_SECRET);
    this.randomCode = new RandomCode();
    this.tokenManager = new JWTTokenManager(config);
    this.mail = new Nodemailer(config);
    this.logger = new FileLogger();
  }
}
