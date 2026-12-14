import { SecurityCode } from '#modules/auth/domain/entities/SecurityCode.js';
import {
  ISecurityCodeRepository,
  TCreateInput,
} from '#modules/auth/domain/repositories/ISecurityCodeRepository.js';
import { SecurityCodeMapper } from '#modules/auth/infra/persistence/SecurityCodeMapper.js';
import { PrismaClient } from '#shared/infra/database/prisma/generated/client.js';

export class SecurityCodeRepositoryPrisma implements ISecurityCodeRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(input: TCreateInput): Promise<SecurityCode> {
    await this.deleteAll(input.user_id);
    const code = SecurityCode.create(input);
    await this.prisma.code.create({
      data: SecurityCodeMapper.toPersistence(code),
    });
    return code;
  }

  async findById(id: string): Promise<SecurityCode | null> {
    const foundCode = await this.prisma.code.findUnique({
      where: {
        id,
      },
    });
    if (!foundCode) return null;
    return SecurityCodeMapper.toDomain(foundCode);
  }

  async findByUserId(userId: string): Promise<SecurityCode | null> {
    const foundCode = await this.prisma.code.findFirst({
      where: {
        user_id: userId,
      },
    });
    if (!foundCode) return null;
    return SecurityCodeMapper.toDomain(foundCode);
  }

  async incrementAttempts(id: string, maxAttempts: number): Promise<boolean> {
    const { count } = await this.prisma.code.updateMany({
      where: {
        id,
        attempts: { lt: maxAttempts },
      },
      data: {
        attempts: { increment: 1 },
      },
    });
    return count === 1;
  }

  async deleteAll(userId: string): Promise<void> {
    await this.prisma.code.deleteMany({
      where: {
        user_id: userId,
      },
    });
  }

  async deleteExpired(): Promise<number> {
    const { count } = await this.prisma.code.deleteMany({
      where: {
        expires_in: { lt: Math.round(Date.now() / 1000) },
      },
    });
    return count;
  }
}
