import { Factory } from './Factory.js';

import { ICodeRepository } from '#domain/repositories/ICodeRepository.js';
import { CodeRepositoryPrisma } from '#infra/database/repositories/prisma/CodeRepositoryPrisma.js';
import { ITokenRepository } from '#domain/repositories/ITokenRepository.js';
import { TokenRepositoryPrisma } from '#infra/database/repositories/prisma/TokenRepositoryPrisma.js';
import { IUserRepository } from '#domain/repositories/IUserRepository.js';
import { UserRepositoryPrisma } from '#infra/database/repositories/prisma/UserRepositoryPrisma.js';

export class RepositoryFactory extends Factory {
  public static getUserRepository(): IUserRepository {
    return this.make('userRepository', UserRepositoryPrisma);
  }

  public static getCodeRepository(): ICodeRepository {
    return this.make('codeRepository', CodeRepositoryPrisma);
  }

  public static getTokenRepository(): ITokenRepository {
    return this.make('tokenRepository', TokenRepositoryPrisma);
  }
}
