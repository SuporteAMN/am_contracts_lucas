import crypto from "node:crypto";
import multer from "multer";
import { documentStorageConfig } from "../../config/documentStorage.js";

const memoryStorage = multer.memoryStorage();

export const documentUploadMiddleware = multer({
  storage: memoryStorage,
  limits: {
    fileSize: documentStorageConfig.maxUploadSize,
  },
  fileFilter: (_req, file, callback) => {
    if (!documentStorageConfig.allowedMimeTypes.includes(file.mimetype)) {
      callback(new Error("Unsupported document mime type"));
      return;
    }

    callback(null, true);
  },
});

export function buildDocumentChecksum(fileBuffer: Buffer) {
  return crypto.createHash("sha256").update(fileBuffer).digest("base64");
}

export function normalizeUploadedOriginalName(fileName: string) {
  if (!/[ÃÂâ�]/.test(fileName)) {
    return fileName;
  }

  try {
    return Buffer.from(fileName, "latin1").toString("utf8");
  } catch {
    return fileName;
  }
}

export function isPdfBuffer(fileBuffer: Buffer) {
  return fileBuffer.subarray(0, 5).toString("utf-8") === "%PDF-";
}

export function sanitizeDocumentFileName(fileName: string) {
  const normalized = fileName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  return normalized || "document.pdf";
}

export function sanitizeDownloadFileName(fileName: string) {
  const safeName = sanitizeDocumentFileName(fileName).replace(/"/g, "");
  return safeName || "document.pdf";
}
