import { env } from '#shared/infra/config/env.js';
import { Prisma } from '#shared/infra/database/Prisma.js';

async function dbReset() {
  if (env.NODE_ENV !== 'development')
    throw new Error(
      `Refusing to reset the database with NODE_ENV=${env.NODE_ENV}. Only allowed in development.`,
    );

  const prisma = Prisma.createClient(env.DATABASE_URL);
  try {
    await prisma.$executeRawUnsafe(`DROP SCHEMA IF EXISTS public CASCADE`);
    await prisma.$executeRawUnsafe(`CREATE SCHEMA IF NOT EXISTS public`);
  } finally {
    await prisma.$disconnect();
  }
}

try {
  await dbReset();
  console.info('\x1b[32m%s\x1b[0m', 'Database successfully reset.');
} catch (erro: any) {
  console.error('❌ Error resetting the database:', erro.message);
  process.exitCode = 1;
}
