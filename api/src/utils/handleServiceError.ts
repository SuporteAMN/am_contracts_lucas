import { ServiceError } from "./serviceError.js";

type ServiceErrorStatusMap = Record<string, number>;

type HandledServiceError = {
  statusCode: number;
  body: {
    message: string;
  };
};

export function handleServiceError(
  error: unknown,
  statusMap: ServiceErrorStatusMap = {},
  fallbackStatusCode = 400,
): HandledServiceError {
  if (error instanceof ServiceError) {
    return {
      statusCode: error.statusCode,
      body: {
        message: error.expose ? error.message : "Internal server error",
      },
    };
  }

  const message =
    error instanceof Error ? error.message : "Internal server error";

  const isKnownError = Object.prototype.hasOwnProperty.call(statusMap, message);
  const statusCode = statusMap[message] ?? fallbackStatusCode;
  const safeMessage =
    statusCode >= 500 && !isKnownError ? "Internal server error" : message;

  return {
    statusCode,
    body: {
      message: safeMessage,
    },
  };
}
