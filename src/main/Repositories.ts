import { PrismaClient } from '#shared/infra/database/prisma/generated/client.js';
import { IUserRepository } from '#modules/users/domain/repositories/IUserRepository.js';
import { ICodeRepository } from '#modules/auth/domain/repositories/ICodeRepository.js';
import { ITokenRepository } from '#modules/auth/domain/repositories/ITokenRepository.js';
import { UserRepositoryPrisma } from '#modules/users/infra/persistence/UserRepositoryPrisma.js';
import { CodeRepositoryPrisma } from '#modules/auth/infra/persistence/CodeRepositoryPrisma.js';
import { TokenRepositoryPrisma } from '#modules/auth/infra/persistence/TokenRepositoryPrisma.js';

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
