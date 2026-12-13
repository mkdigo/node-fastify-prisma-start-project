import { Factory } from './Factory.js';
import { PrismaClient } from '#infra/database/prisma/generated/client.js';
import { Prisma } from '#infra/database/repositories/prisma/Prisma.js';

import { ICodeRepository } from '#domain/repositories/ICodeRepository.js';
import { CodeRepositoryPrisma } from '#infra/database/repositories/prisma/CodeRepositoryPrisma.js';
import { ITokenRepository } from '#domain/repositories/ITokenRepository.js';
import { TokenRepositoryPrisma } from '#infra/database/repositories/prisma/TokenRepositoryPrisma.js';
import { IUserRepository } from '#domain/repositories/IUserRepository.js';
import { UserRepositoryPrisma } from '#infra/database/repositories/prisma/UserRepositoryPrisma.js';

export class RepositoryFactory extends Factory {
  public static getPrismaClient(): PrismaClient {
    return this.make('prismaClient', () => Prisma.createClient());
  }

  public static getUserRepository(): IUserRepository {
    return this.make(
      'userRepository',
      () => new UserRepositoryPrisma(this.getPrismaClient()),
    );
  }

  public static getCodeRepository(): ICodeRepository {
    return this.make(
      'codeRepository',
      () => new CodeRepositoryPrisma(this.getPrismaClient()),
    );
  }

  public static getTokenRepository(): ITokenRepository {
    return this.make(
      'tokenRepository',
      () => new TokenRepositoryPrisma(this.getPrismaClient()),
    );
  }
}
