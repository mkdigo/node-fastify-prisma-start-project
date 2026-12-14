import { Prisma } from '#infra/database/repositories/prisma/Prisma.js';
import { HttpServer } from '#infra/http/HttpServer.js';
import { Container } from './main/Container.js';
import { PrismaRepositories } from './main/Repositories.js';
import { Services } from './main/Services.js';

const prisma = Prisma.createClient();
const container = new Container(new PrismaRepositories(prisma), new Services());
const httpServer = new HttpServer(container.http);

httpServer.server.addHook('onClose', async () => {
  container.dataCleaner.stop();
  await prisma.$disconnect();
});

await httpServer.run();
container.dataCleaner.start();
