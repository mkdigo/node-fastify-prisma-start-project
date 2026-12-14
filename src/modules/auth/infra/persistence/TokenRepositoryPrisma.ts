import { Token } from '#modules/auth/domain/entities/Token.js';
import {
  ITokenRepository,
  TTokenCreateInput,
} from '#modules/auth/domain/repositories/ITokenRepository.js';
import { TokenMapper } from '#modules/auth/infra/persistence/TokenMapper.js';
import { PrismaClient } from '#shared/infra/database/prisma/generated/client.js';

export class TokenRepositoryPrisma implements ITokenRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(input: TTokenCreateInput): Promise<Token> {
    const token = await this.prisma.token.create({
      data: {
        id: input.id,
        user_id: input.user_id,
        session_id: input.session_id,
        expires_at: input.expires_at,
      },
    });
    return TokenMapper.toDomain(token);
  }

  async findById(id: string): Promise<Token | null> {
    const token = await this.prisma.token.findUnique({
      where: {
        id,
      },
    });
    if (!token) return null;
    return TokenMapper.toDomain(token);
  }

  async consume(id: string): Promise<boolean> {
    const { count } = await this.prisma.token.updateMany({
      where: {
        id,
        is_banned: false,
      },
      data: {
        is_banned: true,
      },
    });
    return count === 1;
  }

  async banSession(sessionId: string): Promise<void> {
    await this.prisma.token.updateMany({
      where: {
        session_id: sessionId,
        is_banned: false,
      },
      data: {
        is_banned: true,
      },
    });
  }

  async banAll(userId: string): Promise<void> {
    await this.prisma.token.updateMany({
      where: {
        user_id: userId,
        is_banned: false,
      },
      data: {
        is_banned: true,
      },
    });
  }

  async deleteExpired(): Promise<number> {
    const { count } = await this.prisma.token.deleteMany({
      where: {
        expires_at: { lt: new Date() },
      },
    });
    return count;
  }
}
