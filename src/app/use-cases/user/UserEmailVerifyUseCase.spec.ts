import { UserRepositoryFake } from '#infra/database/repositories/fake/UserRepositoryFake.js';
import { UserEmailVerifyUseCase } from './UserEmailVerifyUseCase.js';
import { CodeRepositoryFake } from '#infra/database/repositories/fake/CodeRepositoryFake.js';
import { ServiceFactory } from '#infra/factories/ServiceFactory.js';
import { TokenRepositoryFake } from '#infra/database/repositories/fake/TokenRepositoryFake.js';
import { JWTTokenManager } from '#infra/auth/JWTTokenManager.js';
import { UserCreateSecurityCodeUseCase } from '../auth/UserCreateSecurityCodeUseCase.js';
import { SessionTokenIssuer } from '#app/services/SessionTokenIssuer.js';

describe('UserEmailVerifyUseCase', () => {
  it('should be able to verify a email', async () => {
    const userRepository = new UserRepositoryFake();
    const codeRepository = new CodeRepositoryFake();
    const tokenRepository = new TokenRepositoryFake();
    const tokenManager = new JWTTokenManager();
    const randomCode = ServiceFactory.getRancomCode();
    const user = await userRepository.findByUsername('user');
    if (!user) {
      expect(false).toBe(true);
      return;
    }
    const userCreateSecurityCodeUseCase = new UserCreateSecurityCodeUseCase(
      userRepository,
      codeRepository,
      randomCode,
    );
    const { code } = await userCreateSecurityCodeUseCase.execute({
      email: user.email,
      type: 'email_verification',
    });
    const userEmailVerifyUseCase = new UserEmailVerifyUseCase(
      userRepository,
      codeRepository,
      new SessionTokenIssuer(tokenManager, tokenRepository),
    );
    expect(user.email_verified_at).toBe(null);
    const { token, refreshToken } = await userEmailVerifyUseCase.execute({
      email: user.email,
      code: code.code,
    });
    const updatedUser = await userRepository.findByUsername('user');
    expect(updatedUser?.email_verified_at).not.toBeNull();
    expect(token).toBeDefined();
    expect(refreshToken).toBeDefined();
  });
});
