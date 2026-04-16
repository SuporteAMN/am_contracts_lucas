CREATE TYPE "SystemModule" AS ENUM (
    'AUTH',
    'USER',
    'PARTNER',
    'PRODUCT',
    'PROCUREMENT_PROCESS',
    'CONTRACT',
    'CONTRACT_PARTY',
    'CONTRACT_PRODUCT',
    'CONTRACT_AMENDMENT',
    'DOCUMENT',
    'AUDIT',
    'EMAIL',
    'REPORT',
    'SYSTEM'
);

CREATE TYPE "SystemLayer" AS ENUM (
    'ROUTE',
    'CONTROLLER',
    'SERVICE',
    'REPOSITORY',
    'MIDDLEWARE',
    'INTEGRATION',
    'INFRASTRUCTURE'
);

CREATE TYPE "ErrorSeverity" AS ENUM (
    'LOW',
    'MEDIUM',
    'HIGH',
    'CRITICAL'
);

CREATE TYPE "ErrorStatus" AS ENUM (
    'OPEN',
    'ACKNOWLEDGED',
    'RESOLVED',
    'IGNORED'
);

CREATE TABLE "system_error_logs" (
    "id" TEXT NOT NULL,
    "module" "SystemModule" NOT NULL,
    "layer" "SystemLayer" NOT NULL,
    "severity" "ErrorSeverity" NOT NULL,
    "status" "ErrorStatus" NOT NULL DEFAULT 'OPEN',
    "message" TEXT NOT NULL,
    "errorCode" TEXT,
    "errorName" TEXT,
    "stackTrace" TEXT,
    "detailsJson" JSONB,
    "environment" TEXT,
    "route" TEXT,
    "httpMethod" TEXT,
    "requestId" TEXT,
    "serviceName" TEXT,
    "hostName" TEXT,
    "userId" TEXT,
    "referenceType" TEXT,
    "referenceId" TEXT,
    "fingerprint" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "resolvedByUserId" TEXT,
    "resolutionNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "system_error_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "system_error_logs_module_idx" ON "system_error_logs"("module");
CREATE INDEX "system_error_logs_layer_idx" ON "system_error_logs"("layer");
CREATE INDEX "system_error_logs_severity_idx" ON "system_error_logs"("severity");
CREATE INDEX "system_error_logs_status_idx" ON "system_error_logs"("status");
CREATE INDEX "system_error_logs_createdAt_idx" ON "system_error_logs"("createdAt");
CREATE INDEX "system_error_logs_userId_idx" ON "system_error_logs"("userId");
CREATE INDEX "system_error_logs_referenceType_referenceId_idx" ON "system_error_logs"("referenceType", "referenceId");
CREATE INDEX "system_error_logs_fingerprint_idx" ON "system_error_logs"("fingerprint");

ALTER TABLE "system_error_logs"
ADD CONSTRAINT "system_error_logs_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "users"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "system_error_logs"
ADD CONSTRAINT "system_error_logs_resolvedByUserId_fkey"
FOREIGN KEY ("resolvedByUserId") REFERENCES "users"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
