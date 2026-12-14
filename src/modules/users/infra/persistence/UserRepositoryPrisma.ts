import {
  IUserRepository,
  TUserCreateInput,
  TUserUpdateInput,
} from '#modules/users/domain/repositories/IUserRepository.js';
import {
  PrismaClient,
  Prisma as PrismaClientNamespace,
} from '#shared/infra/database/prisma/generated/client.js';
import { ConflictError } from '#shared/domain/errors/AppError.js';
import { User } from '#modules/users/domain/entities/User.js';
import { Email } from '#shared/domain/value-objects/Email.js';
import { Cellphone } from '#modules/users/domain/value-objects/Cellphone.js';
import { Zipcode } from '#modules/users/domain/value-objects/Zipcode.js';

export class UserRepositoryPrisma implements IUserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private static readonly uniqueConflicts: Record<string, string> = {
    users_email_key: 'This email has already been taken.',
    users_username_key: 'This username has already been taken.',
  };

  /**
   * Converte a violação de índice único (cadastros simultâneos) em 409.
   * Qualquer outro erro segue como está.
   */
  private toConflict(error: unknown): unknown {
    if (
      !(error instanceof PrismaClientNamespace.PrismaClientKnownRequestError) ||
      error.code !== 'P2002'
    )
      return error;
    const index = (error.meta as any)?.driverAdapterError?.cause?.constraint
      ?.index;
    const message = UserRepositoryPrisma.uniqueConflicts[index];
    return message ? new ConflictError(message) : error;
  }

  async findById(id: string): Promise<User | null> {
    const foundUser = await this.prisma.user.findFirst({
      where: {
        id,
      },
    });
    if (!foundUser) return null;
    return new User({
      ...foundUser,
      email: new Email(foundUser.email),
      cellphone: new Cellphone(foundUser.cellphone),
      zipcode: new Zipcode(foundUser.zipcode),
    });
  }

  async findByUsername(username: string): Promise<User | null> {
    const foundUser = await this.prisma.user.findFirst({
      where: {
        username,
      },
    });
    if (!foundUser) return null;
    return new User({
      ...foundUser,
      email: new Email(foundUser.email),
      cellphone: new Cellphone(foundUser.cellphone),
      zipcode: new Zipcode(foundUser.zipcode),
    });
  }

  async findByEmail(email: Email): Promise<User | null> {
    const foundUser = await this.prisma.user.findFirst({
      where: {
        email: email.address,
      },
    });
    if (!foundUser) return null;
    return new User({
      ...foundUser,
      email: new Email(foundUser.email),
      cellphone: new Cellphone(foundUser.cellphone),
      zipcode: new Zipcode(foundUser.zipcode),
    });
  }

  async list(search: string): Promise<User[]> {
    const users = await this.prisma.user.findMany({
      where: {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { cellphone: { contains: search, mode: 'insensitive' } },
        ],
      },
    });
    return users.map(
      (user) =>
        new User({
          ...user,
          email: new Email(user.email),
          cellphone: new Cellphone(user.cellphone),
          zipcode: new Zipcode(user.zipcode),
        }),
    );
  }

  async create(input: TUserCreateInput): Promise<User> {
    const user = User.create(input);
    const createdUser = await this.prisma.user
      .create({
        data: {
          ...user,
          email: user.email.address,
          cellphone: user.cellphone.value,
          zipcode: user.zipcode.value,
        },
      })
      .catch((error) => {
        throw this.toConflict(error);
      });
    return new User({
      ...createdUser,
      email: new Email(createdUser.email),
      cellphone: new Cellphone(createdUser.cellphone),
      zipcode: new Zipcode(createdUser.zipcode),
    });
  }

  async update(id: string, input: TUserUpdateInput): Promise<User> {
    const updatedUser = await this.prisma.user
      .update({
        where: {
          id,
        },
        data: {
          name: input.name,
          cellphone: input.cellphone.value,
          zipcode: input.zipcode.value,
          state: input.state,
          city: input.city,
          district: input.district,
          address: input.address,
          username: input.username,
        },
      })
      .catch((error) => {
        throw this.toConflict(error);
      });
    return new User({
      ...updatedUser,
      email: new Email(updatedUser.email),
      cellphone: new Cellphone(updatedUser.cellphone),
      zipcode: new Zipcode(updatedUser.zipcode),
    });
  }

  async changePassword(id: string, passwordHash: string): Promise<void> {
    await this.prisma.user.update({
      where: {
        id,
      },
      data: {
        password: passwordHash,
      },
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.user.delete({
      where: { id },
    });
  }

  async emailVerify(id: string): Promise<void> {
    await this.prisma.user.update({
      where: {
        id,
      },
      data: {
        email_verified_at: new Date(),
      },
    });
  }
}
