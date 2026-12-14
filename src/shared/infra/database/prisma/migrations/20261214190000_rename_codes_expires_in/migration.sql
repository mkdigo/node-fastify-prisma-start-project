-- A coluna guarda a data de expiração (segundos desde a época Unix), não
-- uma duração. Renomeada à mão: o Prisma geraria DROP + ADD e perderia os dados.
ALTER TABLE "codes" RENAME COLUMN "expires_in" TO "expires_at";
