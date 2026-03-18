-- CreateEnum
CREATE TYPE "AmendmentType" AS ENUM ('RENEWAL', 'PRICE_ADJUSTMENT', 'TERM_CHANGE', 'SCOPE_CHANGE', 'TERMINATION', 'MIXED', 'OTHER');

-- CreateEnum
CREATE TYPE "AmendmentAdjustType" AS ENUM ('START_DATE', 'END_DATE', 'CURRENT_VALUE', 'STATUS', 'AUTO_RENEWAL', 'PAYMENT_TERMS', 'SCOPE_SUMMARY', 'TERMINATION_DATE', 'OTHER');

-- CreateEnum
CREATE TYPE "ContractEventType" AS ENUM ('CONTRACT_CREATED', 'CONTRACT_UPDATED', 'AMENDMENT_CREATED', 'AMENDMENT_APPLIED', 'CONTRACT_RENEWED', 'CONTRACT_VALUE_CHANGED', 'CONTRACT_TERMINATED', 'DOCUMENT_ATTACHED', 'OTHER');

-- CreateEnum
CREATE TYPE "ReferenceType" AS ENUM ('CONTRACT', 'AMENDMENT', 'DOCUMENT', 'SYSTEM', 'OTHER');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AuditEntityType" ADD VALUE 'AMENDMENT';
ALTER TYPE "AuditEntityType" ADD VALUE 'AMENDMENT_ADJUST';
ALTER TYPE "AuditEntityType" ADD VALUE 'CONTRACT_EVENT';

-- Normalize legacy amendment data before hardening required columns.
UPDATE "contract_amendments"
SET
  "description" = COALESCE("description", "title", 'Aditivo contratual'),
  "effectiveDate" = COALESCE("effectiveDate", "signedAt", "createdAt");

-- AlterTable
ALTER TABLE "contract_amendments"
ALTER COLUMN "title" DROP NOT NULL,
ADD COLUMN "amendmentType_new" "AmendmentType";

UPDATE "contract_amendments"
SET "amendmentType_new" = CASE "amendmentType"
  WHEN 'PRAZO' THEN 'TERM_CHANGE'::"AmendmentType"
  WHEN 'VALOR' THEN 'PRICE_ADJUSTMENT'::"AmendmentType"
  WHEN 'REAJUSTE' THEN 'PRICE_ADJUSTMENT'::"AmendmentType"
  WHEN 'ESCOPO' THEN 'SCOPE_CHANGE'::"AmendmentType"
  WHEN 'PARTES' THEN 'MIXED'::"AmendmentType"
  ELSE 'OTHER'::"AmendmentType"
END;

ALTER TABLE "contract_amendments"
DROP COLUMN "amendmentType";

ALTER TABLE "contract_amendments"
RENAME COLUMN "amendmentType_new" TO "amendmentType";

ALTER TABLE "contract_amendments"
ALTER COLUMN "description" SET NOT NULL,
ALTER COLUMN "effectiveDate" SET NOT NULL,
ALTER COLUMN "amendmentType" SET NOT NULL;

-- AlterTable
ALTER TABLE "contracts" ADD COLUMN     "autoRenewal" BOOLEAN,
ADD COLUMN     "currentValue" DECIMAL(14,2),
ADD COLUMN     "paymentTerms" TEXT,
ADD COLUMN     "scopeSummary" TEXT,
ADD COLUMN     "signatureDate" TIMESTAMP(3),
ALTER COLUMN "contractNumber" DROP NOT NULL;

-- DropEnum
DROP TYPE "ContractAmendmentType";

-- CreateTable
CREATE TABLE "amendment_adjusts" (
    "id" TEXT NOT NULL,
    "amendmentId" TEXT NOT NULL,
    "adjustType" "AmendmentAdjustType" NOT NULL,
    "previousValue" JSONB,
    "newValue" JSONB,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "amendment_adjusts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contract_events" (
    "id" TEXT NOT NULL,
    "contractId" TEXT NOT NULL,
    "type" "ContractEventType" NOT NULL,
    "referenceType" "ReferenceType" NOT NULL,
    "referenceId" TEXT,
    "description" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contract_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "amendment_adjusts_amendmentId_idx" ON "amendment_adjusts"("amendmentId");

-- CreateIndex
CREATE INDEX "amendment_adjusts_adjustType_idx" ON "amendment_adjusts"("adjustType");

-- CreateIndex
CREATE INDEX "contract_events_contractId_createdAt_idx" ON "contract_events"("contractId", "createdAt");

-- CreateIndex
CREATE INDEX "contract_events_type_idx" ON "contract_events"("type");

-- CreateIndex
CREATE INDEX "contract_events_referenceType_referenceId_idx" ON "contract_events"("referenceType", "referenceId");

-- CreateIndex
CREATE INDEX "contract_amendments_amendmentType_idx" ON "contract_amendments"("amendmentType");

-- AddForeignKey
ALTER TABLE "amendment_adjusts" ADD CONSTRAINT "amendment_adjusts_amendmentId_fkey" FOREIGN KEY ("amendmentId") REFERENCES "contract_amendments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_events" ADD CONSTRAINT "contract_events_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "contracts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
