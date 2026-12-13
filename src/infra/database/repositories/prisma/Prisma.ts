import { env } from '#/env.js';
import { PrismaClient } from '#infra/database/prisma/generated/client.js';
import { PrismaPg } from '@prisma/adapter-pg';

export class Prisma {
  public static createClient(
    connectionString: string = env.DATABASE_URL,
  ): PrismaClient {
    const adapter = new PrismaPg({ connectionString });
    return new PrismaClient({ adapter });
  }
}
