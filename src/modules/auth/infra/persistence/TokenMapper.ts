import type { Token as TokenRow } from '#shared/infra/database/prisma/generated/client.js';
import { Token } from '#modules/auth/domain/entities/Token.js';

/** Linha do banco -> Token, campo a campo. */
export class TokenMapper {
  public static toDomain(row: TokenRow): Token {
    return new Token({
      id: row.id,
      user_id: row.user_id,
      session_id: row.session_id,
      is_banned: row.is_banned,
      expires_at: row.expires_at,
    });
  }
}
