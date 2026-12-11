import { ITokenManager } from '#domain/auth/ITokenManager.js';
import { ITokenRepository } from '#domain/repositories/ITokenRepository.js';
import { IUserRepository } from '#domain/repositories/IUserRepository.js';
import { Exception } from '#/Exception.js';
import { UserAuthenticationOutputDTO } from '#app/dtos/user/UserAuthenticationOutputDTO.js';

export class UserRefreshTokenUseCase {
  constructor(
    private userRepository: IUserRepository,
    private tokenRepository: ITokenRepository,
    private tokenManager: ITokenManager,
  ) {}

  public async execute(
    refreshToken: string,
  ): Promise<UserAuthenticationOutputDTO> {
    const { id, userId, type } = this.tokenManager.verify(refreshToken);

    if (type !== 'default')
      throw new Exception({
        code: 403,
        message: 'Forbidden',
      });

    const consumed = await this.tokenRepository.consume(id);

    if (!consumed) {
      await this.tokenRepository.banAll(userId);
      throw new Exception({
        code: 401,
        message: 'Invalid refresh token',
      });
    }

    const foundUser = await this.userRepository.findById(userId);

    if (!foundUser)
      throw new Exception({
        code: 401,
        message: 'Invalid refresh token',
      });

    const newToken = this.tokenManager.create({
      userId: foundUser.id,
      type: 'default',
    });

    const newRefreshToken = this.tokenManager.create(
      {
        userId: foundUser.id,
        type: 'default',
      },
      {
        expiresIn: '7days',
      },
    );

    await this.tokenRepository.create({
      id: newToken.id,
      user_id: foundUser.id,
    });

    await this.tokenRepository.create({
      id: newRefreshToken.id,
      user_id: foundUser.id,
    });

    return { token: newToken, refreshToken: newRefreshToken };
  }
}
