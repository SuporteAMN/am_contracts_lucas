const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000";

type RequestOptions = {
  method?: string;
  body?: unknown;
  token?: string | null;
};

export class ApiError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.statusCode = statusCode;
  }
}

export async function apiRequest<T>(
  path: string,
  { method = "GET", body, token }: RequestOptions = {},
) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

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
