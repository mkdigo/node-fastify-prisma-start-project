import { ITokenManager, TDecoded, TTokenType } from '#domain/auth/ITokenManager.js';
import { ITokenRepository } from '#domain/repositories/ITokenRepository.js';
import { RepositoryFactory } from '#infra/factories/RepositoryFactory.js';
import { TokenManagerFactory } from '#infra/factories/TokenManagerFactory.js';
import { TRequest } from '../HttpServer.js';
import { Exception } from '#/Exception.js';

export class AuthMiddleware {
  constructor(
    private tokenRepository: ITokenRepository = RepositoryFactory.getTokenRepository(),
    private tokenManager: ITokenManager = TokenManagerFactory.get(),
  ) {}

  private tokenDecode = (request: TRequest): TDecoded | null => {
    const match = request.headers.authorization?.match(/^Bearer (\S+)$/);
    if (!match) return null;
    return this.tokenManager.verify(match[1]);
  };

  private setAuth = (request: TRequest, tokenDecoded: TDecoded) => {
    request.auth = {
      tokenId: tokenDecoded.id,
      sessionId: tokenDecoded.sessionId,
      user: {
        id: tokenDecoded.userId,
      },
    };
  };

  /** Autentica a requisição aceitando somente tokens do tipo informado. */
  private authenticate = async (request: TRequest, type: TTokenType) => {
    const decoded = this.tokenDecode(request);

    if (decoded && decoded.type === type) {
      const token = await this.tokenRepository.findById(decoded.id);
      if (token && !token.is_banned) {
        this.setAuth(request, decoded);
        return;
      }
    }

    throw new Exception({
      code: 401,
      message: 'Unauthorized',
    });
  };

  public defaultLogin = async (request: TRequest) => {
    await this.authenticate(request, 'access');
  };

  public passwordReset = async (request: TRequest) => {
    await this.authenticate(request, 'password-reset');
  };
}
