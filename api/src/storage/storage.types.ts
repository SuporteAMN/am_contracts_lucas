import type { Readable } from "node:stream";

export type StorageUploadInput = {
  bucket: string;
  key: string;
  body: Buffer;
  contentType: string;
  contentLength: number;
};

export type StorageUploadResult = {
  bucketName: string;
  storageKey: string;
};

export type StorageDownloadResult = {
  stream: Readable;
  contentType?: string;
  contentLength?: number;
};

export interface StorageProvider {
  ensureBucketExists(bucket: string): Promise<void>;
  upload(input: StorageUploadInput): Promise<StorageUploadResult>;
  delete(bucket: string, key: string): Promise<void>;
  getDownloadInfo(bucket: string, key: string): Promise<StorageDownloadResult>;
  fileExists(bucket: string, key: string): Promise<boolean>;
}
