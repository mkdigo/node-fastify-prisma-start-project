import { PrismaClient } from '#shared/infra/database/prisma/generated/client.js';
import { IUserRepository } from '#modules/users/domain/repositories/IUserRepository.js';
import { ICodeRepository } from '#domain/repositories/ICodeRepository.js';
import { ITokenRepository } from '#domain/repositories/ITokenRepository.js';
import { UserRepositoryPrisma } from '#modules/users/infra/persistence/UserRepositoryPrisma.js';
import { CodeRepositoryPrisma } from '#infra/database/repositories/prisma/CodeRepositoryPrisma.js';
import { TokenRepositoryPrisma } from '#infra/database/repositories/prisma/TokenRepositoryPrisma.js';

export interface IRepositories {
  readonly user: IUserRepository;
  readonly code: ICodeRepository;
  readonly token: ITokenRepository;
}

export class PrismaRepositories implements IRepositories {
  readonly user: IUserRepository;
  readonly code: ICodeRepository;
  readonly token: ITokenRepository;

  constructor(prisma: PrismaClient) {
    this.user = new UserRepositoryPrisma(prisma);
    this.code = new CodeRepositoryPrisma(prisma);
    this.token = new TokenRepositoryPrisma(prisma);
  }
}
