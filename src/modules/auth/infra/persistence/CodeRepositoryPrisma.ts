import { Code } from '#modules/auth/domain/entities/Code.js';
import {
  ICodeRepository,
  TCreateInput,
} from '#modules/auth/domain/repositories/ICodeRepository.js';
import { PrismaClient } from '#shared/infra/database/prisma/generated/client.js';

export class CodeRepositoryPrisma implements ICodeRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(input: TCreateInput): Promise<Code> {
    await this.deleteAll(input.user_id);
    const code = Code.create(input);
    await this.prisma.code.create({
      data: {
        ...code,
      },
    });
    return code;
  }

  async findById(id: string): Promise<Code | null> {
    const foundCode = await this.prisma.code.findFirst({
      where: {
        id,
      },
    });
    if (!foundCode) return null;
    return new Code({ ...foundCode });
  }

  async findByUserId(userId: string): Promise<Code | null> {
    const foundCode = await this.prisma.code.findFirst({
      where: {
        user_id: userId,
      },
    });
    if (!foundCode) return null;
    return new Code({ ...foundCode });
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
