import { ITokenManager, TDecoded, TTokenType } from '#modules/auth/application/ports/ITokenManager.js';
import { ITokenRepository } from '#modules/auth/domain/repositories/ITokenRepository.js';
import { TRequest } from '#shared/infra/http/HttpServer.js';
import { AuthenticationError } from '#shared/domain/errors/AppError.js';

export class AuthMiddleware {
  constructor(
    private tokenRepository: ITokenRepository,
    private tokenManager: ITokenManager,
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
      const isValid =
        token &&
        !token.isRevoked() &&
        token.belongsTo(decoded.userId, decoded.sessionId);
      if (isValid) {
        this.setAuth(request, decoded);
        return;
      }
    }

    throw new AuthenticationError('Unauthorized');
  };

  public defaultLogin = async (request: TRequest) => {
    await this.authenticate(request, 'access');
  };

  public passwordReset = async (request: TRequest) => {
    await this.authenticate(request, 'password-reset');
  };
}
