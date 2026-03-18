export type StorageUploadInput = {
  bucketName: string;
  key: string;
  body: Buffer;
  contentType: string;
  checksum?: string;
};

export type StorageUploadResult = {
  bucketName: string;
  key: string;
  checksum?: string;
  size: number;
};

export type StorageObjectStream = {
  stream: NodeJS.ReadableStream;
  contentLength?: number;
  contentType?: string;
  checksum?: string;
};

export interface StorageProvider {
  readonly providerName: "MINIO" | "OTHER";
  ensureBucket(bucketName: string): Promise<void>;
  upload(input: StorageUploadInput): Promise<StorageUploadResult>;
  delete(bucketName: string, key: string): Promise<void>;
  fileExists(bucketName: string, key: string): Promise<boolean>;
  getObjectStream(bucketName: string, key: string): Promise<StorageObjectStream>;
}
