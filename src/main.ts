import { env } from '#shared/infra/config/env.js';
import { Prisma } from '#shared/infra/database/Prisma.js';
import { HttpServer } from '#shared/infra/http/HttpServer.js';
import { Container } from './main/Container.js';
import { PrismaRepositories } from './main/Repositories.js';
import { Services } from './main/Services.js';

const prisma = Prisma.createClient(env.DATABASE_URL);
const container = new Container(new PrismaRepositories(prisma), new Services(env));
const httpServer = new HttpServer(container.http, env, container.logger);

httpServer.server.addHook('onClose', async () => {
  container.dataCleaner.stop();
  await prisma.$disconnect();
});

await httpServer.run();
container.dataCleaner.start();
