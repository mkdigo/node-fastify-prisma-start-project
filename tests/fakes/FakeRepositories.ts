import { IRepositories } from '#/main/Repositories.js';
import { IUserRepository } from '#modules/users/domain/repositories/IUserRepository.js';
import { ISecurityCodeRepository } from '#modules/auth/domain/repositories/ISecurityCodeRepository.js';
import { ITokenRepository } from '#modules/auth/domain/repositories/ITokenRepository.js';
import { UserRepositoryFake } from './UserRepositoryFake.js';
import { SecurityCodeRepositoryFake } from './SecurityCodeRepositoryFake.js';
import { TokenRepositoryFake } from './TokenRepositoryFake.js';

export class FakeRepositories implements IRepositories {
  readonly user: IUserRepository;
  readonly code: ISecurityCodeRepository;
  readonly token: ITokenRepository;

  constructor(overrides: Partial<IRepositories> = {}) {
    this.user = overrides.user ?? new UserRepositoryFake();
    this.code = overrides.code ?? new SecurityCodeRepositoryFake();
    this.token = overrides.token ?? new TokenRepositoryFake();
  }
}
