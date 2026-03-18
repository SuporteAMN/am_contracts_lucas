import { documentStorageConfig } from "../config/documentStorage.js";
import { minioStorageProvider } from "./minioStorageProvider.js";
import type { StorageProvider } from "./storageProvider.js";

let provider: StorageProvider | null = null;

export function getStorageProvider(): StorageProvider {
  if (provider) {
    return provider;
  }

  switch (documentStorageConfig.provider) {
    case "MINIO":
      provider = minioStorageProvider;
      return provider;
    default:
      throw new Error(`Unsupported storage provider: ${documentStorageConfig.provider}`);
  }
}

export async function ensureDocumentStorageReady() {
  const storageProvider = getStorageProvider();
  await storageProvider.ensureBucket(documentStorageConfig.minio.bucket);
}
