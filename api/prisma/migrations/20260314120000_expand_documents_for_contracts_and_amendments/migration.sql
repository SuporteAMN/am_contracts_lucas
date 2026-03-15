-- CreateEnum
CREATE TYPE "DocumentStatus" AS ENUM ('ACTIVE', 'REPLACED', 'ARCHIVED', 'DELETED');

-- Rename document type enum values through a temporary enum
CREATE TYPE "DocumentType_new" AS ENUM (
    'CONTRACT',
    'CONTRACT_ATTACHMENT',
    'CONTRACT_AMENDMENT',
    'AMENDMENT_ATTACHMENT',
    'OUTRO'
);

ALTER TABLE "documents"
ALTER COLUMN "type" TYPE "DocumentType_new"
USING (
    CASE "type"::text
        WHEN 'CONTRATO' THEN 'CONTRACT'::"DocumentType_new"
        WHEN 'ADITIVO' THEN 'CONTRACT_AMENDMENT'::"DocumentType_new"
        WHEN 'REAJUSTE' THEN 'CONTRACT_ATTACHMENT'::"DocumentType_new"
        WHEN 'COMUNICADO' THEN 'CONTRACT_ATTACHMENT'::"DocumentType_new"
        WHEN 'EDITAL' THEN 'CONTRACT_ATTACHMENT'::"DocumentType_new"
        WHEN 'ATA' THEN 'CONTRACT_ATTACHMENT'::"DocumentType_new"
        WHEN 'PARECER' THEN 'CONTRACT_ATTACHMENT'::"DocumentType_new"
        ELSE 'OUTRO'::"DocumentType_new"
    END
);

ALTER TYPE "DocumentType" RENAME TO "DocumentType_old";
ALTER TYPE "DocumentType_new" RENAME TO "DocumentType";
DROP TYPE "DocumentType_old";

-- AlterTable
ALTER TABLE "documents"
ADD COLUMN "contractAmendmentId" TEXT,
ADD COLUMN "replacedByDocumentId" TEXT,
ADD COLUMN "mimeType" TEXT,
ADD COLUMN "status" "DocumentStatus" NOT NULL DEFAULT 'ACTIVE';

UPDATE "documents"
SET "mimeType" = 'application/pdf'
WHERE "mimeType" IS NULL;

UPDATE "documents"
SET "fileName" = 'document.pdf'
WHERE "fileName" IS NULL;

ALTER TABLE "documents"
ALTER COLUMN "mimeType" SET NOT NULL,
ALTER COLUMN "fileName" SET NOT NULL;

-- CreateIndex
CREATE INDEX "documents_contractAmendmentId_idx" ON "documents"("contractAmendmentId");

-- CreateIndex
CREATE INDEX "documents_status_idx" ON "documents"("status");

-- AddForeignKey
ALTER TABLE "documents"
ADD CONSTRAINT "documents_contractAmendmentId_fkey"
FOREIGN KEY ("contractAmendmentId") REFERENCES "contract_amendments"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents"
ADD CONSTRAINT "documents_replacedByDocumentId_fkey"
FOREIGN KEY ("replacedByDocumentId") REFERENCES "documents"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
