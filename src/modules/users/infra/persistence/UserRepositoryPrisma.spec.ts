import { jest } from '@jest/globals';
import { Prisma as PrismaClientNamespace } from '#shared/infra/database/prisma/generated/client.js';
import { User } from '#modules/users/domain/entities/User.js';
import { Email } from '#shared/domain/value-objects/Email.js';
import { Cellphone } from '#modules/users/domain/value-objects/Cellphone.js';
import { Zipcode } from '#modules/users/domain/value-objects/Zipcode.js';
import { ConflictError } from '#shared/domain/errors/AppError.js';
import { Prisma } from '#shared/infra/database/Prisma.js';
import { UserRepositoryPrisma } from './UserRepositoryPrisma.js';
import { env } from '#shared/infra/config/env.js';

// Formato do erro do Prisma 7 com o adapter pg (conferido no Postgres).
const uniqueViolation = (index: string) =>
  new PrismaClientNamespace.PrismaClientKnownRequestError(
    `duplicate key value violates unique constraint "${index}"`,
    {
      code: 'P2002',
      clientVersion: PrismaClientNamespace.prismaVersion.client,
      meta: {
        modelName: 'User',
        driverAdapterError: {
          name: 'DriverAdapterError',
          cause: {
            originalCode: '23505',
            kind: 'UniqueConstraintViolation',
            constraint: { index },
            table: 'users',
          },
        },
      },
    },
  );

describe('UserRepositoryPrisma', () => {
  const prisma = Prisma.createClient(env.DATABASE_URL);
  const repository = new UserRepositoryPrisma(prisma);
  const input = {
    name: 'User Test',
    email: new Email('usertest@mail.com'),
    cellphone: new Cellphone('(11) 91234-1234'),
    zipcode: new Zipcode('12345-123'),
    state: 'State',
    city: 'City',
    district: 'Center',
    address: 'Address',
    username: 'usertest',
  };
  const user = User.create({ ...input, passwordHash: 'hash' });

  const mockCreate = (error: unknown) =>
    jest.spyOn(prisma.user, 'create').mockRejectedValue(error as never);
  const mockUpdate = (error: unknown) =>
    jest.spyOn(prisma.user, 'update').mockRejectedValue(error as never);

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it.each([
    ['users_email_key', 'This email has already been taken.'],
    ['users_username_key', 'This username has already been taken.'],
  ])(
    'should turn a unique violation on %s into a 409 when creating',
    async (index, message) => {
      mockCreate(uniqueViolation(index));

      const promise = repository.create({ ...input, passwordHash: 'hash' });

      await expect(promise).rejects.toBeInstanceOf(ConflictError);
      await expect(promise).rejects.toMatchObject({ name: 'ConflictError', message });
    },
  );

  it('should turn a unique violation on the username into a 409 when updating', async () => {
    mockUpdate(uniqueViolation('users_username_key'));

    await expect(repository.update(user.id, user)).rejects.toMatchObject({
      name: 'ConflictError',
      message: 'This username has already been taken.',
    });
  });

  it('should rethrow other errors unchanged', async () => {
    const unknownIndex = uniqueViolation('users_other_key');
    mockCreate(unknownIndex);
    await expect(
      repository.create({ ...input, passwordHash: 'hash' }),
    ).rejects.toBe(unknownIndex);

    const generic = new Error('connection lost');
    mockUpdate(generic);
    await expect(repository.update(user.id, user)).rejects.toBe(generic);
  });
});
