import {
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutObjectCommand,
  DeleteObjectCommand,
  CreateBucketCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { Readable } from "node:stream";
import { documentStorageConfig } from "../config/documentStorage.js";
import type {
  StorageObjectStream,
  StorageProvider,
  StorageUploadInput,
  StorageUploadResult,
} from "./storageProvider.js";

function createClient() {
  const config = documentStorageConfig.minio;

  return new S3Client({
    region: config.region,
    endpoint: `${config.useSsl ? "https" : "http"}://${config.endpoint}:${config.port}`,
    forcePathStyle: config.forcePathStyle,
    credentials: {
      accessKeyId: config.accessKey,
      secretAccessKey: config.secretKey,
    },
  });
}

function toReadableStream(body: unknown): NodeJS.ReadableStream {
  if (body instanceof Readable) {
    return body;
  }

  if (body && typeof (body as any).transformToWebStream === "function") {
    return Readable.fromWeb((body as any).transformToWebStream());
  }

  if (body && typeof (body as any)[Symbol.asyncIterator] === "function") {
    return Readable.from(body as AsyncIterable<Uint8Array>);
  }

  throw new Error("Storage object stream could not be read");
}

class MinioStorageProvider implements StorageProvider {
  readonly providerName = "MINIO" as const;

  private readonly client = createClient();

  private readonly ensuredBuckets = new Set<string>();

  async ensureBucket(bucketName: string) {
    if (this.ensuredBuckets.has(bucketName)) {
      return;
    }

    try {
      await this.client.send(new HeadBucketCommand({ Bucket: bucketName }));
    } catch {
      await this.client.send(new CreateBucketCommand({ Bucket: bucketName }));
    }

    this.ensuredBuckets.add(bucketName);
  }

  async upload(input: StorageUploadInput): Promise<StorageUploadResult> {
    await this.ensureBucket(input.bucketName);

    await this.client.send(
      new PutObjectCommand({
        Bucket: input.bucketName,
        Key: input.key,
        Body: input.body,
        ContentType: input.contentType,
        ChecksumSHA256: input.checksum,
      }),
    );

    const result: StorageUploadResult = {
      bucketName: input.bucketName,
      key: input.key,
      size: input.body.byteLength,
    };

    if (input.checksum) {
      result.checksum = input.checksum;
    }

    return result;
  }

  async delete(bucketName: string, key: string) {
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: bucketName,
        Key: key,
      }),
    );
  }

  async fileExists(bucketName: string, key: string) {
    try {
      await this.client.send(
        new HeadObjectCommand({
          Bucket: bucketName,
          Key: key,
        }),
      );
      return true;
    } catch {
      return false;
    }
  }

  async getObjectStream(bucketName: string, key: string): Promise<StorageObjectStream> {
    const response = await this.client.send(
      new GetObjectCommand({
        Bucket: bucketName,
        Key: key,
      }),
    );

    const result: StorageObjectStream = {
      stream: toReadableStream(response.Body),
    };

    if (response.ContentLength !== undefined) {
      result.contentLength = response.ContentLength;
    }

    if (response.ContentType !== undefined) {
      result.contentType = response.ContentType;
    }

    if (response.ChecksumSHA256 !== undefined) {
      result.checksum = response.ChecksumSHA256;
    }

    return result;
  }
}

export const minioStorageProvider = new MinioStorageProvider();
