import { IServices } from '#/main/Services.js';
import { IPasswordHasher } from '#modules/users/application/ports/IPasswordHasher.js';
import { ICodeHasher } from '#modules/auth/application/ports/ICodeHasher.js';
import { IRandomCode } from '#modules/auth/application/ports/IRandomCode.js';
import { IMail } from '#shared/application/ports/IMail.js';
import { ITokenManager } from '#modules/auth/application/ports/ITokenManager.js';
import { BcryptHasher } from '#modules/users/infra/crypto/BcryptHasher.js';
import { HmacCodeHasher } from '#modules/auth/infra/crypto/HmacCodeHasher.js';
import { RandomCode } from '#modules/auth/infra/crypto/RandomCode.js';
import { JWTTokenManager } from '#modules/auth/infra/jwt/JWTTokenManager.js';
import { MailFake } from '#tests/fakes/MailFake.js';
import { LoggerFake } from '#tests/fakes/LoggerFake.js';
import { ILogger } from '#shared/application/ports/ILogger.js';
import { env } from '#shared/infra/config/env.js';

/** Criptografia e tokens reais; e-mail e log fake. */
export class TestServices implements IServices {
  readonly passwordHasher: IPasswordHasher;
  readonly codeHasher: ICodeHasher;
  readonly randomCode: IRandomCode;
  readonly tokenManager: ITokenManager;
  readonly mail: IMail;
  readonly logger: ILogger;

  constructor(overrides: Partial<IServices> = {}) {
    this.passwordHasher = overrides.passwordHasher ?? new BcryptHasher();
    this.codeHasher = overrides.codeHasher ?? new HmacCodeHasher(env.APP_SECRET);
    this.randomCode = overrides.randomCode ?? new RandomCode();
    this.tokenManager = overrides.tokenManager ?? new JWTTokenManager(env);
    this.mail = overrides.mail ?? new MailFake();
    this.logger = overrides.logger ?? new LoggerFake();
  }
}
