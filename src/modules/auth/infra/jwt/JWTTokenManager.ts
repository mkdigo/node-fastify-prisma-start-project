import jwt, { Algorithm, Secret } from 'jsonwebtoken';
import { randomUUID } from 'crypto';
import {
  ITokenManager,
  TDecoded,
  TOKEN_TYPES,
  TPayload,
  TTokenCreateOptions,
  TTokenCreateOutput,
} from '#modules/auth/application/ports/ITokenManager.js';
import { env } from '#shared/infra/config/env.js';
import { AuthenticationError } from '#shared/domain/errors/AppError.js';

export class JWTTokenManager implements ITokenManager {
  private readonly algorithm: Algorithm = 'HS256';
  private readonly issuer: string;
  private readonly audience: string;
  private secret: Secret;

  constructor() {
    this.secret = env.JWT_SECRET;
    this.issuer = env.JWT_ISSUER;
    this.audience = env.JWT_AUDIENCE;
  }
  public create(
    payload: TPayload,
    options?: TTokenCreateOptions,
  ): TTokenCreateOutput {
    const id = randomUUID();
    const expiresIn = options?.expiresIn || env.JWT_EXPIRES_IN;
    const content = jwt.sign({ ...payload, id }, this.secret, {
      algorithm: this.algorithm,
      issuer: this.issuer,
      audience: this.audience,
      expiresIn,
    });
    const { exp } = jwt.decode(content) as { exp: number };
    return { id, content, expiresAt: new Date(exp * 1000) };
  }

  public verify(token: string): TDecoded {
    let decoded: unknown;
    try {
      decoded = jwt.verify(token, this.secret, {
        algorithms: [this.algorithm],
        issuer: this.issuer,
        audience: this.audience,
      });
    } catch (error: any) {
      // A mensagem da biblioteca ("invalid signature", "jwt malformed" etc.)
      // não vai para o cliente. Só o token expirado é diferenciado, porque
      // o cliente pode usar essa informação para renovar a sessão.
      const message =
        error instanceof jwt.TokenExpiredError
          ? 'Token expired'
          : 'Invalid token';
      throw new AuthenticationError(message);
    }
    if (!this.isDecoded(decoded))
      throw new AuthenticationError('Invalid token');
    return decoded;
  }

  private isDecoded(value: unknown): value is TDecoded {
    if (typeof value !== 'object' || value === null) return false;
    const { id, userId, sessionId, type, exp, iat } = value as Record<
      string,
      unknown
    >;
    const isId = (v: unknown) => typeof v === 'string' && v.length > 0;
    return (
      isId(id) &&
      isId(userId) &&
      isId(sessionId) &&
      TOKEN_TYPES.includes(type as TDecoded['type']) &&
      typeof exp === 'number' &&
      typeof iat === 'number'
    );
  }
}
