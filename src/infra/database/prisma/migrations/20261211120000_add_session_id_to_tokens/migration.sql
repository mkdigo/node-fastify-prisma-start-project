-- Os tokens existentes usam o tipo antigo ('default') e não possuem sessão:
-- já não são aceitos pela aplicação, então são removidos.
DELETE FROM "tokens";

-- AlterTable
ALTER TABLE "tokens" ADD COLUMN     "session_id" TEXT NOT NULL;

-- CreateIndex
CREATE INDEX "tokens_session_id_idx" ON "tokens"("session_id");
