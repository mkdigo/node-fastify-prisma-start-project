import { IServices } from '#/main/Services.js';
import { IPasswordHasher } from '#modules/users/application/ports/IPasswordHasher.js';
import { ICodeHasher } from '#domain/services/ICodeHasher.js';
import { IRandomCode } from '#domain/services/IRandomCode.js';
import { IMail } from '#shared/application/ports/IMail.js';
import { ITokenManager } from '#domain/auth/ITokenManager.js';
import { BcryptHasher } from '#modules/users/infra/crypto/BcryptHasher.js';
import { HmacCodeHasher } from '#infra/services/HmacCodeHasher.js';
import { RandomCode } from '#infra/services/RandomCode.js';
import { JWTTokenManager } from '#infra/auth/JWTTokenManager.js';
import { MailFake } from '#tests/fakes/MailFake.js';

/** Criptografia e tokens reais; e-mail fake. */
export class TestServices implements IServices {
  readonly passwordHasher: IPasswordHasher;
  readonly codeHasher: ICodeHasher;
  readonly randomCode: IRandomCode;
  readonly tokenManager: ITokenManager;
  readonly mail: IMail;

  constructor(overrides: Partial<IServices> = {}) {
    this.passwordHasher = overrides.passwordHasher ?? new BcryptHasher();
    this.codeHasher = overrides.codeHasher ?? new HmacCodeHasher();
    this.randomCode = overrides.randomCode ?? new RandomCode();
    this.tokenManager = overrides.tokenManager ?? new JWTTokenManager();
    this.mail = overrides.mail ?? new MailFake();
  }
}
