/// <reference types="node" />
import 'dotenv/config';
import { defineConfig } from 'prisma/config';
import { DatabaseUrl } from './src/shared/infra/config/DatabaseUrl.js';

export default defineConfig({
  schema: 'src/shared/infra/database/prisma/schema.prisma',
  migrations: {
    path: 'src/shared/infra/database/prisma/migrations',
  },
  datasource: {
    url: DatabaseUrl.build(process.env),
  },
});
