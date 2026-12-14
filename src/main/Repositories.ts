import { PrismaClient } from '#shared/infra/database/prisma/generated/client.js';
import { IUserRepository } from '#modules/users/domain/repositories/IUserRepository.js';
import { ISecurityCodeRepository } from '#modules/auth/domain/repositories/ISecurityCodeRepository.js';
import { ITokenRepository } from '#modules/auth/domain/repositories/ITokenRepository.js';
import { UserRepositoryPrisma } from '#modules/users/infra/persistence/UserRepositoryPrisma.js';
import { SecurityCodeRepositoryPrisma } from '#modules/auth/infra/persistence/SecurityCodeRepositoryPrisma.js';
import { TokenRepositoryPrisma } from '#modules/auth/infra/persistence/TokenRepositoryPrisma.js';

export interface IRepositories {
  readonly user: IUserRepository;
  readonly code: ISecurityCodeRepository;
  readonly token: ITokenRepository;
}

export class PrismaRepositories implements IRepositories {
  readonly user: IUserRepository;
  readonly code: ISecurityCodeRepository;
  readonly token: ITokenRepository;

  constructor(prisma: PrismaClient) {
    this.user = new UserRepositoryPrisma(prisma);
    this.code = new SecurityCodeRepositoryPrisma(prisma);
    this.token = new TokenRepositoryPrisma(prisma);
  }
}
