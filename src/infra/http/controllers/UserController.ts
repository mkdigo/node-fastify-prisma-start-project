import { TReply, TRequest } from '../HttpServer.js';

import { IUserRepository } from '#domain/repositories/IUserRepository.js';
import { ICodeRepository } from '#domain/repositories/ICodeRepository.js';
import { Email } from '#domain/value-objects/Email.js';
import { Cellphone } from '#domain/value-objects/Cellphone.js';
import { Zipcode } from '#domain/value-objects/Zipcode.js';
import { Password } from '#domain/value-objects/Password.js';

import { UserCreateUseCase } from '#app/use-cases/user/UserCreateUseCase.js';
import { UserUpdateUseCase } from '#app/use-cases/user/UserUpdateUseCase.js';
import { UserDeleteUseCase } from '#app/use-cases/user/UserDeleteUseCase.js';
import { UserEmailVerifyUseCase } from '#app/use-cases/user/UserEmailVerifyUseCase.js';
import { UserCreateSecurityCodeUseCase } from '#app/use-cases/auth/UserCreateSecurityCodeUseCase.js';
import { SessionTokenIssuer } from '#app/services/SessionTokenIssuer.js';

import { RepositoryFactory } from '#infra/factories/RepositoryFactory.js';
import { TokenManagerFactory } from '#infra/factories/TokenManagerFactory.js';
import { ServiceFactory } from '#infra/factories/ServiceFactory.js';
import { VerificationCodeMail } from '#infra/emails/VerificationCodeMail.js';

import { UserResource } from '../resources/UserResource.js';
import { UserPolicy } from '../policies/UserPolicy.js';
import { RefreshTokenCookie } from '../cookies/RefreshTokenCookie.js';
import {
  TUserCreateBody,
  TUserUpdateBody,
  TUserIdParams,
  TUserEmailVerifySendCodeBody,
  TUserEmailVerifyBody,
} from '../schemas/zod/UserSchemas.js';

export class UserController {
  private userRepository: IUserRepository;
  private codeRepository: ICodeRepository;
  private refreshTokenCookie: RefreshTokenCookie;

  constructor() {
    this.userRepository = RepositoryFactory.getUserRepository();
    this.codeRepository = RepositoryFactory.getCodeRepository();
    this.refreshTokenCookie = new RefreshTokenCookie();
  }

  public create = async (
    request: TRequest<{ Body: TUserCreateBody }>,
    reply: TReply,
  ) => {
    UserPolicy.create(request);
    const input = {
      ...request.body,
      email: new Email(request.body.email),
      cellphone: new Cellphone(request.body.cellphone),
      zipcode: new Zipcode(request.body.zipcode),
      password: new Password(request.body.password),
    };
    const passwordHasher = ServiceFactory.getPasswordHasher();
    const userCreateUseCase = new UserCreateUseCase(
      this.userRepository,
      passwordHasher,
    );
    const user = await userCreateUseCase.execute(input);
    const randomCode = ServiceFactory.getRancomCode();
    const userCreateSecurityCodeUseCase = new UserCreateSecurityCodeUseCase(
      this.userRepository,
      this.codeRepository,
      randomCode,
      ServiceFactory.getCodeHasher(),
    );
    // O usuário acabou de ser criado, então o resultado nunca é null aqui.
    const result = await userCreateSecurityCodeUseCase.execute({
      email: user.email,
      type: 'email_verification',
    });
    if (result) {
      const mailService = new VerificationCodeMail();
      await mailService.send({
        email: user.email,
        code: result.code,
        subject: 'Verifique seu e-mail',
      });
    }
    const userResource = new UserResource();
    reply.code(201).send({ user: userResource.single(user) });
  };

  public update = async (
    request: TRequest<{ Params: TUserIdParams; Body: TUserUpdateBody }>,
    reply: TReply,
  ) => {
    const userId: string = request.params.userId;
    UserPolicy.update(request, userId);
    const input = {
      name: request.body.name,
      cellphone: request.body.cellphone
        ? new Cellphone(request.body.cellphone)
        : undefined,
      zipcode: request.body.zipcode
        ? new Zipcode(request.body.zipcode)
        : undefined,
      state: request.body.state,
      city: request.body.city,
      district: request.body.district,
      address: request.body.address,
      username: request.body.username,
    };

    const userCreateUseCase = new UserUpdateUseCase(this.userRepository);
    const user = await userCreateUseCase.execute(userId, input);
    const userResource = new UserResource();
    reply.send({ user: userResource.single(user) });
  };

  public delete = async (
    request: TRequest<{ Params: TUserIdParams }>,
    reply: TReply,
  ) => {
    const userId: string = request.params.userId;
    UserPolicy.delete(request, userId);
    const userDeleteUseCase = new UserDeleteUseCase(this.userRepository);
    await userDeleteUseCase.execute(userId);
    reply.send({ success: true });
  };

  public emailVerifySendCode = async (
    request: TRequest<{ Body: TUserEmailVerifySendCodeBody }>,
    reply: TReply,
  ) => {
    const email = new Email(request.body.email);

    const randomCode = ServiceFactory.getRancomCode();
    const userCreateSecurityCodeUseCase = new UserCreateSecurityCodeUseCase(
      this.userRepository,
      this.codeRepository,
      randomCode,
      ServiceFactory.getCodeHasher(),
    );
    const result = await userCreateSecurityCodeUseCase.execute({
      email,
      type: 'email_verification',
    });

    // Mesma resposta, exista o e-mail ou não (evita enumeração de usuários).
    if (result) {
      new VerificationCodeMail().sendInBackground({
        email: result.user.email,
        code: result.code,
        subject: 'Verifique seu e-mail',
      });
    }

    reply.send({ success: true });
  };

  public emailVerify = async (
    request: TRequest<{ Body: TUserEmailVerifyBody }>,
    reply: TReply,
  ) => {
    const input = {
      email: new Email(request.body.email),
      code: request.body.code,
    };
    const sessionTokenIssuer = new SessionTokenIssuer(
      TokenManagerFactory.get(),
      RepositoryFactory.getTokenRepository(),
    );
    const userEmailVerifyUseCase = new UserEmailVerifyUseCase(
      this.userRepository,
      this.codeRepository,
      sessionTokenIssuer,
      ServiceFactory.getCodeHasher(),
    );
    const { token, refreshToken } = await userEmailVerifyUseCase.execute(input);
    this.refreshTokenCookie.set(reply, refreshToken.content);
    reply.send({ token: token.content });
  };
}
