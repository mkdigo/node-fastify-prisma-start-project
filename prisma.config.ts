/// <reference types="node" />
import 'dotenv/config';
import { defineConfig } from 'prisma/config';
import { DatabaseUrl } from './src/infra/database/DatabaseUrl.js';

export default defineConfig({
  schema: 'src/infra/database/prisma/schema.prisma',
  migrations: {
    path: 'src/infra/database/prisma/migrations',
  },
  datasource: {
    url: DatabaseUrl.build(process.env),
  },
});
