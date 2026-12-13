import { ITokenManager } from '#domain/auth/ITokenManager.js';
import { JWTTokenManager } from '#infra/auth/JWTTokenManager.js';
import { Factory } from './Factory.js';

export class TokenManagerFactory extends Factory {
  public static get(): ITokenManager {
    return this.make('tokenManager', () => new JWTTokenManager());
  }
}
