import jwt, { Secret } from 'jsonwebtoken';
import { randomUUID } from 'crypto';
import {
  ITokenManager,
  TDecoded,
  TPayload,
  TTokenCreateOptions,
  TTokenCreateOutput,
} from '#domain/auth/ITokenManager.js';
import { env } from '#/env.js';
import { Exception } from '#/Exception.js';

export class JWTTokenManager implements ITokenManager {
  private secret: Secret;

  constructor() {
    this.secret = env.JWT_SECRET;
  }
  public create(
    payload: TPayload,
    options?: TTokenCreateOptions,
  ): TTokenCreateOutput {
    const id = randomUUID();
    const expiresIn = options?.expiresIn || env.JWT_EXPIRES_IN;
    return {
      id,
      content: jwt.sign({ ...payload, id }, this.secret, { expiresIn }),
    };
  }

  public verify(token: string): TDecoded {
    try {
      return jwt.verify(token, this.secret) as TDecoded;
    } catch (error: any) {
      // A mensagem da biblioteca ("invalid signature", "jwt malformed" etc.)
      // não vai para o cliente. Só o token expirado é diferenciado, porque
      // o cliente pode usar essa informação para renovar a sessão.
      const message =
        error instanceof jwt.TokenExpiredError ? 'Token expired' : 'Invalid token';
      throw new Exception({ code: 401, message });
    }
  }
}
