CREATE TYPE "StorageProvider" AS ENUM ('MINIO', 'OTHER');

CREATE TYPE "DocumentType_new" AS ENUM (
  'ORIGINAL_CONTRACT',
  'AMENDMENT',
  'ATTACHMENT',
  'SUPPORTING_DOCUMENT',
  'SIGNED_DOCUMENT',
  'OTHER'
);

ALTER TABLE "documents"
  ALTER COLUMN "contractId" DROP NOT NULL;

ALTER TABLE "documents"
  ALTER COLUMN "type" TYPE "DocumentType_new"
  USING (
    CASE "type"::text
      WHEN 'CONTRACT' THEN 'ORIGINAL_CONTRACT'::"DocumentType_new"
      WHEN 'CONTRACT_ATTACHMENT' THEN 'ATTACHMENT'::"DocumentType_new"
      WHEN 'CONTRACT_AMENDMENT' THEN 'AMENDMENT'::"DocumentType_new"
      WHEN 'AMENDMENT_ATTACHMENT' THEN 'ATTACHMENT'::"DocumentType_new"
      ELSE 'OTHER'::"DocumentType_new"
    END
  );

ALTER TYPE "DocumentType" RENAME TO "DocumentType_old";
ALTER TYPE "DocumentType_new" RENAME TO "DocumentType";
DROP TYPE "DocumentType_old";

ALTER TABLE "documents"
  ADD COLUMN "originalFileName" TEXT,
  ADD COLUMN "fileSize" INTEGER,
  ADD COLUMN "storageProvider" "StorageProvider",
  ADD COLUMN "bucketName" TEXT,
  ADD COLUMN "storageKey" TEXT,
  ADD COLUMN "checksum" TEXT,
  ADD COLUMN "notes" TEXT;

UPDATE "documents"
SET
  "originalFileName" = "fileName",
  "fileSize" = 0,
  "storageProvider" = 'OTHER'::"StorageProvider",
  "bucketName" = 'legacy-external',
  "storageKey" = "fileUrl",
  "notes" = "description";

ALTER TABLE "documents"
  ALTER COLUMN "originalFileName" SET NOT NULL,
  ALTER COLUMN "fileSize" SET NOT NULL,
  ALTER COLUMN "storageProvider" SET NOT NULL,
  ALTER COLUMN "bucketName" SET NOT NULL,
  ALTER COLUMN "storageKey" SET NOT NULL;

ALTER TABLE "documents"
  DROP COLUMN "fileUrl",
  DROP COLUMN "description";

CREATE INDEX "documents_storageProvider_bucketName_idx"
ON "documents"("storageProvider", "bucketName");

CREATE INDEX "documents_bucketName_storageKey_idx"
ON "documents"("bucketName", "storageKey");
