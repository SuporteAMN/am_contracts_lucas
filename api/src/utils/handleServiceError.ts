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

  const statusCode = statusMap[message] ?? fallbackStatusCode;

  return {
    statusCode,
    body: {
      message,
    },
  };
}
