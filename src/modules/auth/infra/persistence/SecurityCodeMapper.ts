import type { Code as CodeRow } from '#shared/infra/database/prisma/generated/client.js';
import { SecurityCode } from '#modules/auth/domain/entities/SecurityCode.js';

/** Linha do banco <-> SecurityCode, campo a campo. */
export class SecurityCodeMapper {
  public static toDomain(row: CodeRow): SecurityCode {
    return new SecurityCode({
      id: row.id,
      user_id: row.user_id,
      code: row.code,
      type: row.type,
      expires_in: row.expires_in,
      attempts: row.attempts,
    });
  }

  public static toPersistence(code: SecurityCode): CodeRow {
    return {
      id: code.id,
      user_id: code.user_id,
      code: code.code,
      type: code.type,
      expires_in: code.expires_in,
      attempts: code.attempts,
    };
  }
}
