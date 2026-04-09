function resolveDefaultApiBaseUrl() {
  if (typeof window === "undefined") {
    return "http://localhost:3000";
  }

  const protocol = window.location.protocol || "http:";
  const host = window.location.hostname || "localhost";

  return `${protocol}//${host}:3000`;
}

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? resolveDefaultApiBaseUrl();

type RequestOptions = {
  method?: string;
  body?: unknown;
  token?: string | null;
  retryOnAuthFailure?: boolean;
};

type MultipartRequestOptions = {
  method?: string;
  formData: FormData;
  token?: string | null;
  retryOnAuthFailure?: boolean;
};

type DownloadRequestOptions = {
  method?: string;
  token?: string | null;
  retryOnAuthFailure?: boolean;
};

type TokenRefreshHandler = () => Promise<string | null>;

let tokenRefreshHandler: TokenRefreshHandler | null = null;

export class ApiError extends Error {
  statusCode: number;
  errors?: Array<{ field?: string; message: string }>;

  constructor(
    message: string,
    statusCode: number,
    errors?: Array<{ field?: string; message: string }>,
  ) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
  }
}

export function registerTokenRefreshHandler(
  handler: TokenRefreshHandler | null,
) {
  tokenRefreshHandler = handler;
}

export async function apiRequest<T>(
  path: string,
  {
    method = "GET",
    body,
    token,
    retryOnAuthFailure = true,
  }: RequestOptions = {},
) {
  const requestUrl = `${API_BASE_URL}${path}`;

  const sendRequest = async (resolvedToken?: string | null) =>
    fetch(requestUrl, {
      method,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(resolvedToken ? { Authorization: `Bearer ${resolvedToken}` } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });

  let response = await sendRequest(token);

  if (
    response.status === 401 &&
    token &&
    retryOnAuthFailure &&
    tokenRefreshHandler
  ) {
    const refreshedToken = await tokenRefreshHandler();

    if (refreshedToken) {
      response = await sendRequest(refreshedToken);
    }
  }

  const hasJsonBody =
    response.headers.get("content-type")?.includes("application/json") ?? false;
  const responseBody = hasJsonBody ? await response.json() : null;

  if (!response.ok) {
    throw new ApiError(
      responseBody?.message ?? "Unexpected API error",
      response.status,
      responseBody?.errors,
    );
  }

  return responseBody as T;
}

export async function apiMultipartRequest<T>(
  path: string,
  {
    method = "POST",
    formData,
    token,
    retryOnAuthFailure = true,
  }: MultipartRequestOptions,
) {
  const requestUrl = `${API_BASE_URL}${path}`;

  const sendRequest = async (resolvedToken?: string | null) =>
    fetch(requestUrl, {
      method,
      credentials: "include",
      headers: {
        ...(resolvedToken ? { Authorization: `Bearer ${resolvedToken}` } : {}),
      },
      body: formData,
    });

  let response = await sendRequest(token);

  if (
    response.status === 401 &&
    token &&
    retryOnAuthFailure &&
    tokenRefreshHandler
  ) {
    const refreshedToken = await tokenRefreshHandler();

    if (refreshedToken) {
      response = await sendRequest(refreshedToken);
    }
  }

  const hasJsonBody =
    response.headers.get("content-type")?.includes("application/json") ?? false;
  const responseBody = hasJsonBody ? await response.json() : null;

  if (!response.ok) {
    throw new ApiError(
      responseBody?.message ?? "Unexpected API error",
      response.status,
      responseBody?.errors,
    );
  }

  return responseBody as T;
}

export async function apiDownload(
  path: string,
  {
    method = "GET",
    token,
    retryOnAuthFailure = true,
  }: DownloadRequestOptions = {},
) {
  const requestUrl = `${API_BASE_URL}${path}`;

  const sendRequest = async (resolvedToken?: string | null) =>
    fetch(requestUrl, {
      method,
      credentials: "include",
      headers: {
        ...(resolvedToken ? { Authorization: `Bearer ${resolvedToken}` } : {}),
      },
    });

  let response = await sendRequest(token);

  if (
    response.status === 401 &&
    token &&
    retryOnAuthFailure &&
    tokenRefreshHandler
  ) {
    const refreshedToken = await tokenRefreshHandler();

    if (refreshedToken) {
      response = await sendRequest(refreshedToken);
    }
  }

  if (!response.ok) {
    const hasJsonBody =
      response.headers.get("content-type")?.includes("application/json") ?? false;
    const responseBody = hasJsonBody ? await response.json() : null;

    throw new ApiError(
      responseBody?.message ?? "Unexpected API error",
      response.status,
      responseBody?.errors,
    );
  }

  const blob = await response.blob();
  const contentDisposition = response.headers.get("content-disposition") ?? "";
  const utf8FileNameMatch = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i);
  const fileNameMatch = contentDisposition.match(/filename="?([^";]+)"?/i);
  const resolvedFileName = utf8FileNameMatch?.[1]
    ? decodeURIComponent(utf8FileNameMatch[1])
    : fileNameMatch?.[1];

  return {
    blob,
    fileName: resolvedFileName ?? "download.bin",
  };
}

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "EDITOR" | "VIEWER";
  active: boolean;
};

export type AuthProfileResponse = {
  message: string;
  user: AuthUser;
  passwordExpired: boolean;
};

export type LoginResponse = {
  token: string;
  accessToken: string;
  mustChangePassword: boolean;
  passwordExpired: boolean;
};

export type ChangePasswordResponse = LoginResponse;
