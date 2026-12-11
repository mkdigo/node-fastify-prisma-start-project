import { Token } from '#/domain/entities/Token.js';
import {
  ITokenRepository,
  TTokenCreateInput,
} from '#/domain/repositories/ITokenRepository.js';
import { Prisma } from './Prisma.js';

export class TokenRepositoryPrisma extends Prisma implements ITokenRepository {
  async create(input: TTokenCreateInput): Promise<Token> {
    const token = await this.prisma.token.create({
      data: {
        ...input,
      },
    });
    return new Token({ ...token });
  }

  async findById(id: string): Promise<Token | null> {
    const token = await this.prisma.token.findFirst({
      where: {
        id,
      },
    });
    if (!token) return null;
    return new Token({ ...token });
  }

  async ban(id: string): Promise<void> {
    await this.prisma.token.update({
      where: {
        id,
      },
      data: {
        is_banned: true,
      },
    });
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
}
