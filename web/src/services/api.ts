export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000";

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

type TokenRefreshHandler = () => Promise<string | null>;

let tokenRefreshHandler: TokenRefreshHandler | null = null;

export class ApiError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.statusCode = statusCode;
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
    );
  }

  return responseBody as T;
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
  refreshToken: string;
  mustChangePassword: boolean;
  passwordExpired: boolean;
};

export type ChangePasswordResponse = LoginResponse;
