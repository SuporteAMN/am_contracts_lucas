CREATE UNIQUE INDEX "documents_single_active_amendment_main_idx"
ON "documents" ("contractAmendmentId")
WHERE "contractAmendmentId" IS NOT NULL
  AND "type" = 'CONTRACT_AMENDMENT'
  AND "status" = 'ACTIVE';
