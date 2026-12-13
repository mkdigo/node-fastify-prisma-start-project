import { Factory } from './Factory.js';
import { IEnvFileValidator } from '#/domain/validator/IEnvFileValidator.js';
import { IPrimitiveValidator } from '#domain/validator/IPrimitiveValidator.js';
import { EnvFileValidator } from '#infra/http/validators/zod/EnvFileValidator.js';
import { PrimitiveValidator } from '#infra/http/validators/zod/PrimitiveValidator.js';

export class ValidatorFactory extends Factory {
  public static getEnvFileValidator(): IEnvFileValidator {
    return this.make('envFileValidator', () => new EnvFileValidator());
  }

  public static getPrimitiveValidator(): IPrimitiveValidator {
    return this.make('primitiveValidator', () => new PrimitiveValidator());
  }
}
