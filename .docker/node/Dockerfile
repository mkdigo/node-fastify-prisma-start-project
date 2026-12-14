# Estágio 1: Build e Geração do Prisma
FROM node:26.15.0-slim AS builder
WORKDIR /app

COPY . .

RUN npm ci

# Valores fictícios só para o prisma.config.ts montar a URL no build
RUN POSTGRES_USER=build POSTGRES_PASSWORD=build POSTGRES_HOST=db \
    POSTGRES_PORT=5432 POSTGRES_DB=build npx prisma generate
RUN npm run build

# Estágio 2: Imagem Final de Produção
FROM node:26.15.0-slim AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./

RUN npm ci --omit=dev && npm cache clean --force

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma.config.ts .
COPY --from=builder /app/src/shared/infra/database/prisma ./src/shared/infra/database/prisma
COPY --from=builder /app/src/shared/infra/config/DatabaseUrl.ts ./src/shared/infra/config/DatabaseUrl.ts

# O Logger grava em /app/logs; o resto da aplicação fica somente leitura
# para o usuário que roda o processo.
RUN mkdir logs && chown node:node logs
USER node

EXPOSE 3000

# exec: o node substitui o sh e recebe o SIGTERM do docker stop.
CMD ["sh", "-c", "npx prisma migrate deploy && exec node dist/main.js"]
