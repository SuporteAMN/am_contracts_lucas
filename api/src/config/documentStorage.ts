function parseBoolean(value: string | undefined, fallback: boolean) {
  if (value === undefined) {
    return fallback;
  }

  return value.toLowerCase() === "true";
}

function parseNumber(value: string | undefined, fallback: number) {
  if (!value) {
    return fallback;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export const documentStorageConfig = {
  provider: process.env.DOCUMENT_STORAGE_PROVIDER ?? "MINIO",
  minio: {
    endpoint: process.env.MINIO_ENDPOINT ?? "localhost",
    port: parseNumber(process.env.MINIO_PORT, 9000),
    accessKey: process.env.MINIO_ACCESS_KEY ?? "",
    secretKey: process.env.MINIO_SECRET_KEY ?? "",
    bucket: process.env.MINIO_BUCKET ?? "contracts-documents",
    useSsl: parseBoolean(process.env.MINIO_USE_SSL, false),
    region: process.env.MINIO_REGION ?? "us-east-1",
    forcePathStyle: parseBoolean(process.env.MINIO_FORCE_PATH_STYLE, true),
  },
  maxUploadSize: parseNumber(process.env.MAX_UPLOAD_SIZE, 10 * 1024 * 1024),
  allowedMimeTypes: (process.env.ALLOWED_DOCUMENT_MIME_TYPES ?? "application/pdf")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean),
};

if (documentStorageConfig.provider === "MINIO") {
  if (!documentStorageConfig.minio.accessKey || !documentStorageConfig.minio.secretKey) {
    throw new Error(
      "MINIO_ACCESS_KEY and MINIO_SECRET_KEY must be configured when using MINIO storage",
    );
  }
}
