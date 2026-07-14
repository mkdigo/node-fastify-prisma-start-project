import { env } from '#/env.js';
import { PrismaClient } from '#infra/database/prisma/generated/client.js';
import { PrismaPg } from '@prisma/adapter-pg';

export class Prisma {
  public prisma: PrismaClient;

  constructor() {
    const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });
    this.prisma = new PrismaClient({ adapter });
  }
}
