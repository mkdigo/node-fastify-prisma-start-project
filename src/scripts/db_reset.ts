import { Prisma } from '#infra/database/repositories/prisma/Prisma.js';

async function dbReset() {
  const prisma = new Prisma().prisma;

  await prisma.$executeRawUnsafe(`DROP SCHEMA IF EXISTS public CASCADE`);
  await prisma.$executeRawUnsafe(`CREATE SCHEMA IF NOT EXISTS public`);

  await prisma.$disconnect();
}

try {
  (async () => {
    await dbReset();
    console.info('\x1b[32m%s\x1b[0m', 'Database successfully reset.');
  })();
} catch (erro: any) {
  console.error('❌ Error resetting the database', erro.message);
}
