ALTER TABLE "partners"
ADD COLUMN "cnpj" TEXT;

CREATE UNIQUE INDEX "partners_cnpj_key" ON "partners"("cnpj");
CREATE INDEX "partners_cnpj_idx" ON "partners"("cnpj");
