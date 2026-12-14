import { createHmac } from 'crypto';
import { env } from '#shared/infra/config/env.js';
import { ICodeHasher } from '#modules/auth/application/ports/ICodeHasher.js';

/**
 * HMAC-SHA256 com o APP_SECRET como chave. Um SHA-256 simples não basta: os
 * códigos têm poucas combinações e seriam quebrados por força bruta a partir
 * de um dump do banco. Com HMAC, também é preciso o segredo.
 */
export class HmacCodeHasher implements ICodeHasher {
  constructor(private readonly secret: string = env.APP_SECRET) {}

  public hash(code: string): string {
    return createHmac('sha256', this.secret)
      .update(code.trim().toUpperCase())
      .digest('hex');
  }
}
