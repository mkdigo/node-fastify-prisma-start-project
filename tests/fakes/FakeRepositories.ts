import { IRepositories } from '#/main/Repositories.js';
import { IUserRepository } from '#modules/users/domain/repositories/IUserRepository.js';
import { ICodeRepository } from '#modules/auth/domain/repositories/ICodeRepository.js';
import { ITokenRepository } from '#modules/auth/domain/repositories/ITokenRepository.js';
import { UserRepositoryFake } from './UserRepositoryFake.js';
import { CodeRepositoryFake } from './CodeRepositoryFake.js';
import { TokenRepositoryFake } from './TokenRepositoryFake.js';

export class FakeRepositories implements IRepositories {
  readonly user: IUserRepository;
  readonly code: ICodeRepository;
  readonly token: ITokenRepository;

  constructor(overrides: Partial<IRepositories> = {}) {
    this.user = overrides.user ?? new UserRepositoryFake();
    this.code = overrides.code ?? new CodeRepositoryFake();
    this.token = overrides.token ?? new TokenRepositoryFake();
  }
}
