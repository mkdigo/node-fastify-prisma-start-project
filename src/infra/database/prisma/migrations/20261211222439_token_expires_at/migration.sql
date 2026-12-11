-- Tokens existentes ficam como expirados e saem na próxima limpeza.
ALTER TABLE "tokens" ADD COLUMN     "expires_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "tokens" ALTER COLUMN "expires_at" DROP DEFAULT;

-- CreateIndex
CREATE INDEX "tokens_expires_at_idx" ON "tokens"("expires_at");
