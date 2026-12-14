import { Token } from '#modules/auth/domain/entities/Token.js';
import {
  ITokenRepository,
  TTokenCreateInput,
} from '#modules/auth/domain/repositories/ITokenRepository.js';

export class TokenRepositoryFake implements ITokenRepository {
  private tokens: Token[] = [];

  async create(input: TTokenCreateInput): Promise<Token> {
    const token = new Token({ ...input, is_banned: false });
    this.tokens.push(token);
    return token;
  }

  async findById(id: string): Promise<Token | null> {
    const tokens = this.tokens.filter((token) => token.id === id);
    if (tokens.length === 0) return null;
    return tokens[0];
  }

  async consume(id: string): Promise<boolean> {
    const token = await this.findById(id);
    if (!token || token.is_banned) return false;
    this.banWhere((token) => token.id === id);
    return true;
  }

  async banSession(sessionId: string): Promise<void> {
    this.banWhere((token) => token.session_id === sessionId);
  }

  async banAll(userId: string): Promise<void> {
    this.banWhere((token) => token.user_id === userId);
  }

  async deleteExpired(): Promise<number> {
    const now = Date.now();
    const total = this.tokens.length;
    this.tokens = this.tokens.filter((token) => token.expires_at.getTime() >= now);
    return total - this.tokens.length;
  }

  private banWhere(predicate: (token: Token) => boolean): void {
    this.tokens = this.tokens.map((token) =>
      predicate(token) ? new Token({ ...token, is_banned: true }) : token,
    );
  }
}
