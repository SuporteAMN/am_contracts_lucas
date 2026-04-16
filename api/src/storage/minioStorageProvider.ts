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
import { ServiceError } from "../utils/serviceError.js";
import { captureSystemError } from "../utils/captureSystemError.js";
import type {
  StorageObjectStream,
  StorageProvider,
  StorageUploadInput,
  StorageUploadResult,
} from "./storageProvider.js";
import {
  ErrorSeverity,
  SystemLayer,
  SystemModule,
} from "../modules/SystemErrorLog/systemErrorLogService.js";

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
      try {
        await this.client.send(new CreateBucketCommand({ Bucket: bucketName }));
      } catch (error) {
        await captureSystemError(error, {
          module: SystemModule.DOCUMENT,
          layer: SystemLayer.INTEGRATION,
          severity: ErrorSeverity.CRITICAL,
          details: {
            operation: "ensureBucket",
            bucketName,
          },
          serviceName: "minioStorageProvider.ensureBucket",
          referenceType: "STORAGE_BUCKET",
          referenceId: bucketName,
        });

        throw new ServiceError("Document storage integration failed.", {
          statusCode: 502,
          code: "DOCUMENT_STORAGE_INTEGRATION_FAILED",
        });
      }
    }

    this.ensuredBuckets.add(bucketName);
  }

  async upload(input: StorageUploadInput): Promise<StorageUploadResult> {
    await this.ensureBucket(input.bucketName);

    try {
      await this.client.send(
        new PutObjectCommand({
          Bucket: input.bucketName,
          Key: input.key,
          Body: input.body,
          ContentType: input.contentType,
          ChecksumSHA256: input.checksum,
        }),
      );
    } catch (error) {
      await captureSystemError(error, {
        module: SystemModule.DOCUMENT,
        layer: SystemLayer.INTEGRATION,
        severity: ErrorSeverity.HIGH,
        details: {
          operation: "upload",
          bucketName: input.bucketName,
          key: input.key,
          contentType: input.contentType,
          size: input.body.byteLength,
        },
        serviceName: "minioStorageProvider.upload",
        referenceType: "STORAGE_OBJECT",
        referenceId: input.key,
      });

      throw new ServiceError("Document storage integration failed.", {
        statusCode: 502,
        code: "DOCUMENT_STORAGE_INTEGRATION_FAILED",
      });
    }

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
    try {
      await this.client.send(
        new DeleteObjectCommand({
          Bucket: bucketName,
          Key: key,
        }),
      );
    } catch (error) {
      await captureSystemError(error, {
        module: SystemModule.DOCUMENT,
        layer: SystemLayer.INTEGRATION,
        severity: ErrorSeverity.MEDIUM,
        details: {
          operation: "delete",
          bucketName,
          key,
        },
        serviceName: "minioStorageProvider.delete",
        referenceType: "STORAGE_OBJECT",
        referenceId: key,
      });

      throw new ServiceError("Document storage integration failed.", {
        statusCode: 502,
        code: "DOCUMENT_STORAGE_INTEGRATION_FAILED",
      });
    }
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
    let response;

    try {
      response = await this.client.send(
        new GetObjectCommand({
          Bucket: bucketName,
          Key: key,
        }),
      );
    } catch (error) {
      await captureSystemError(error, {
        module: SystemModule.DOCUMENT,
        layer: SystemLayer.INTEGRATION,
        severity: ErrorSeverity.HIGH,
        details: {
          operation: "getObjectStream",
          bucketName,
          key,
        },
        serviceName: "minioStorageProvider.getObjectStream",
        referenceType: "STORAGE_OBJECT",
        referenceId: key,
      });

      throw new ServiceError("Document storage integration failed.", {
        statusCode: 502,
        code: "DOCUMENT_STORAGE_INTEGRATION_FAILED",
      });
    }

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
