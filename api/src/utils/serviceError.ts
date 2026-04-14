export class ServiceError extends Error {
  statusCode: number;

  code: string;

  expose: boolean;

  constructor(
    message: string,
    {
      statusCode = 400,
      code = "SERVICE_ERROR",
      expose = true,
    }: {
      statusCode?: number;
      code?: string;
      expose?: boolean;
    } = {},
  ) {
    super(message);
    this.name = "ServiceError";
    this.statusCode = statusCode;
    this.code = code;
    this.expose = expose;
  }
}
