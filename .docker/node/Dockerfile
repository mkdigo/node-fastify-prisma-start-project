# Estágio 1: Build e Geração do Prisma
FROM node:24.14.1-slim AS builder
WORKDIR /app

COPY . .

RUN npm ci

# Injeta uma URL fictícia apenas para o Prisma passar na validação de build
ENV DATABASE_URL="postgresql://admin:admin@db:5432/accounting"
RUN npx prisma generate
RUN npm run build

# Estágio 2: Imagem Final de Produção
FROM node:24.14.1-slim AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./

RUN npm ci --omit=dev && npm cache clean --force

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma.config.ts .
COPY --from=builder /app/src/infra/database/prisma ./src/infra/database/prisma

# O Logger grava em /app/logs; o resto da aplicação fica somente leitura
# para o usuário que roda o processo.
RUN mkdir logs && chown node:node logs
USER node

EXPOSE 3000

CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main.js"]
