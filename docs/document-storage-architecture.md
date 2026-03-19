# Document Storage Architecture

## Purpose

The document repository stores structured metadata in PostgreSQL and binary
content in object storage.

For the current local and homologation baseline, the chosen provider is MinIO
running in Docker with an S3-compatible API.

## Core Decision

The platform does not store PDFs or attachments as `bytea` in PostgreSQL.

Responsibilities are separated as follows:

- PostgreSQL:
  - document metadata
  - domain links
  - status and replacement history
  - uploader reference
  - storage reference (`bucketName`, `storageKey`, `storageProvider`)
- MinIO:
  - binary file content

## Main Model

`Document` stores:

- `contractId`
- `amendmentId`
- `documentType`
- `fileName`
- `originalFileName`
- `mimeType`
- `fileSize`
- `storageProvider`
- `bucketName`
- `storageKey`
- `checksum`
- `uploadedByUserId`
- `uploadedAt`
- `status`
- `notes`

## Object Organization

Objects are organized with governance-oriented keys:

- contract document:
  - `contracts/{contractId}/documents/{documentId}/{safeFileName}`
- amendment document:
  - `contracts/{contractId}/amendments/{amendmentId}/documents/{documentId}/{safeFileName}`

## Storage Abstraction

The backend uses a storage abstraction with operations such as:

- `ensureBucket`
- `upload`
- `delete`
- `fileExists`
- `getObjectStream`

The first concrete provider is `MinioStorageProvider`, but the contract is
ready for future providers such as AWS S3, Cloudflare R2, or Supabase Storage.

## Upload Flow

1. The backend receives the multipart upload.
2. It validates MIME type, maximum size, and a basic PDF file signature.
3. It calculates a checksum.
4. It generates an internal storage key.
5. It uploads the binary content to MinIO.
6. It persists the metadata in PostgreSQL.
7. If metadata persistence fails, it compensates by deleting the uploaded
   object.

## Download Flow

For the current stage, document retrieval is served by the backend through
authenticated streaming, with:

- role-based access checks
- password freshness enforcement
- sanitized `Content-Disposition`
- lightweight rate limiting for repeated artifact access

## Infrastructure

The local Docker Compose now includes:

- PostgreSQL
- MinIO
- MinIO init job for bucket creation

The MinIO container credentials are read from the root `.env` used by Docker Compose.
The backend reads its own MinIO access credentials from `api/.env`.
Both files must stay aligned for local and homologation environments.

Relevant ports:

- MinIO S3 API: `9000`
- MinIO Console: `9001`

## Environment Variables

Important API variables:

- `DOCUMENT_STORAGE_PROVIDER`
- `MINIO_ENDPOINT`
- `MINIO_PORT`
- `MINIO_ACCESS_KEY`
- `MINIO_SECRET_KEY`
- `MINIO_BUCKET`
- `MINIO_USE_SSL`
- `MINIO_REGION`
- `MINIO_FORCE_PATH_STYLE`
- `MAX_UPLOAD_SIZE`
- `ALLOWED_DOCUMENT_MIME_TYPES`

Important infrastructure variables in the repository root `.env`:

- `MINIO_ROOT_USER`
- `MINIO_ROOT_PASSWORD`
- `MINIO_BUCKET`
- `MINIO_API_PORT`
- `MINIO_CONSOLE_PORT`

## Domain Relationship

```mermaid
flowchart LR
    Contract["Contract"]
    Amendment["Amendment"]
    Document["Document (metadata)"]
    Postgres["PostgreSQL"]
    MinIO["MinIO Object Storage"]

    Contract --> Document
    Amendment --> Document
    Document --> Postgres
    Document --> MinIO
```
