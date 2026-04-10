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
