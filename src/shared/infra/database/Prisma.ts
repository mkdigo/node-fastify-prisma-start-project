import { PrismaClient } from '#shared/infra/database/prisma/generated/client.js';
import { PrismaPg } from '@prisma/adapter-pg';

export class Prisma {
  public static createClient(connectionString: string): PrismaClient {
    const adapter = new PrismaPg({ connectionString });
    return new PrismaClient({ adapter });
  }
}
