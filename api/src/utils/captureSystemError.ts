import crypto from "node:crypto";
import os from "node:os";
import type { Request } from "express";
import { ServiceError } from "./serviceError.js";
import {
  systemErrorLogService,
  ErrorSeverity,
  ErrorStatus,
  SystemLayer,
  SystemModule,
  type CreateSystemErrorLogInput,
} from "../modules/SystemErrorLog/systemErrorLogService.js";

const SENSITIVE_KEY_PATTERNS = [
  "password",
  "token",
  "secret",
  "authorization",
  "cookie",
  "set-cookie",
  "api-key",
  "apikey",
  "smtp_password",
  "accesskey",
  "secretkey",
];

type CaptureSystemErrorContext = {
  module: SystemModule;
  layer: SystemLayer;
  severity?: ErrorSeverity;
  status?: ErrorStatus;
  details?: unknown;
  request?: Request;
  userId?: string;
  referenceType?: string;
  referenceId?: string;
  serviceName?: string;
  route?: string;
  httpMethod?: string;
  requestId?: string;
};

type NormalizedError = {
  message: string;
  errorName?: string;
  errorCode?: string;
  stackTrace?: string;
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSensitiveKey(key: string) {
  const normalized = key.trim().toLowerCase();
  return SENSITIVE_KEY_PATTERNS.some((pattern) => normalized.includes(pattern));
}

function truncateString(value: string, maxLength = 4000) {
  return value.length > maxLength ? `${value.slice(0, maxLength)}…` : value;
}

function sanitizeValue(value: unknown, depth = 0): unknown {
  if (depth > 4) {
    return "[truncated]";
  }

  if (
    value === null ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }

  if (typeof value === "string") {
    return truncateString(value, 2000);
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (Buffer.isBuffer(value)) {
    return `[buffer:${value.byteLength}]`;
  }

  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => sanitizeValue(item, depth + 1));
  }

  if (isPlainObject(value)) {
    const result: Record<string, unknown> = {};

    for (const [key, nestedValue] of Object.entries(value)) {
      if (isSensitiveKey(key)) {
        result[key] = "[redacted]";
        continue;
      }

      result[key] = sanitizeValue(nestedValue, depth + 1);
    }

    return result;
  }

  return truncateString(String(value), 1000);
}

function normalizeError(error: unknown): NormalizedError {
  if (error instanceof ServiceError) {
    return {
      message: truncateString(error.message, 2000),
      errorName: error.name,
      ...(error.code !== undefined && { errorCode: error.code }),
      ...(error.stack !== undefined && {
        stackTrace: truncateString(error.stack, 12000),
      }),
    };
  }

  if (error instanceof Error) {
    const code =
      "code" in error && typeof error.code === "string" ? error.code : undefined;

    return {
      message: truncateString(error.message, 2000),
      errorName: error.name,
      ...(code !== undefined && { errorCode: code }),
      ...(error.stack !== undefined && {
        stackTrace: truncateString(error.stack, 12000),
      }),
    };
  }

  if (typeof error === "string") {
    return {
      message: truncateString(error, 2000),
    };
  }

  return {
    message: "Unexpected non-error failure captured.",
    errorName: typeof error,
    stackTrace: truncateString(JSON.stringify(sanitizeValue(error)), 12000),
  };
}

function buildFingerprint(
  normalizedError: NormalizedError,
  context: CaptureSystemErrorContext,
) {
  const payload = [
    context.module,
    context.layer,
    normalizedError.errorName ?? "",
    normalizedError.errorCode ?? "",
    normalizedError.message,
    context.route ?? context.request?.originalUrl ?? "",
    context.referenceType ?? "",
    context.referenceId ?? "",
  ].join("|");

  return crypto.createHash("sha256").update(payload).digest("hex");
}

function buildRequestDetails(request: Request | undefined) {
  if (!request) {
    return undefined;
  }

  const user = (request as any).user;

  return sanitizeValue({
    params: request.params,
    query: request.query,
    body: request.body,
    ip: request.ip,
    userAgent: request.headers["user-agent"],
    userId:
      user && typeof user === "object" && "id" in user
        ? String((user as { id: string }).id)
        : undefined,
  });
}

export async function captureSystemError(
  error: unknown,
  context: CaptureSystemErrorContext,
) {
  try {
    const normalizedError = normalizeError(error);
    const requestUserId =
      context.request && (context.request as any).user?.id
        ? String((context.request as any).user.id)
        : undefined;
    const requestId =
      context.requestId ??
      (context.request && (context.request as any).requestId
        ? String((context.request as any).requestId)
        : undefined) ??
      (context.request?.headers["x-request-id"]
        ? String(context.request.headers["x-request-id"])
        : undefined);
    const route = context.route ?? context.request?.originalUrl;
    const httpMethod = context.httpMethod ?? context.request?.method;
    const sanitizedContextDetails = sanitizeValue(context.details);
    const sanitizedRequestDetails = buildRequestDetails(context.request);
    const detailsPayload: Record<string, unknown> = {
      ...(isPlainObject(sanitizedContextDetails) ? sanitizedContextDetails : {}),
      ...(sanitizedRequestDetails !== undefined && {
        request: sanitizedRequestDetails,
      }),
    };
    const detailsCandidate =
      Object.keys(detailsPayload).length > 0
        ? detailsPayload
        : sanitizedContextDetails;
    const details =
      detailsCandidate !== null && detailsCandidate !== undefined
        ? detailsCandidate
        : undefined;

    const resolvedUserId = context.userId ?? requestUserId;
    const payload: CreateSystemErrorLogInput = {
      module: context.module,
      layer: context.layer,
      severity: context.severity ?? ErrorSeverity.MEDIUM,
      status: context.status ?? ErrorStatus.OPEN,
      message: normalizedError.message,
      ...(normalizedError.errorName !== undefined && {
        errorName: normalizedError.errorName,
      }),
      ...(normalizedError.errorCode !== undefined && {
        errorCode: normalizedError.errorCode,
      }),
      ...(normalizedError.stackTrace !== undefined && {
        stackTrace: normalizedError.stackTrace,
      }),
      ...(details !== undefined && { detailsJson: details }),
      ...(process.env.NODE_ENV !== undefined && {
        environment: process.env.NODE_ENV,
      }),
      ...(route !== undefined && { route }),
      ...(httpMethod !== undefined && { httpMethod }),
      ...(requestId !== undefined && { requestId }),
      ...(context.serviceName !== undefined && {
        serviceName: context.serviceName,
      }),
      hostName: os.hostname(),
      ...(resolvedUserId !== undefined && { userId: resolvedUserId }),
      ...(context.referenceType !== undefined && {
        referenceType: context.referenceType,
      }),
      ...(context.referenceId !== undefined && {
        referenceId: context.referenceId,
      }),
      fingerprint: buildFingerprint(normalizedError, context),
    };

    await systemErrorLogService.create(payload);
  } catch (loggingError) {
    console.error("System error logging failed", loggingError, {
      originalError: error,
      context: sanitizeValue(context.details),
    });
  }
}
