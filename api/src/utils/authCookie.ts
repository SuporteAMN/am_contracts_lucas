import type { Request, Response } from "express";

const REFRESH_COOKIE_NAME =
  process.env.REFRESH_TOKEN_COOKIE_NAME ?? "amcontracts_refresh";

function parseBoolean(value: string | undefined, fallback: boolean) {
  if (value === undefined) {
    return fallback;
  }

  return value.toLowerCase() === "true";
}

function parseNumber(value: string | undefined, fallback: number) {
  if (!value) {
    return fallback;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: parseBoolean(process.env.REFRESH_TOKEN_COOKIE_SECURE, false),
    path: "/auth",
    maxAge: parseNumber(process.env.REFRESH_TOKEN_COOKIE_MAX_AGE_MS, 30 * 24 * 60 * 60 * 1000),
  };
}

export function setRefreshTokenCookie(res: Response, refreshToken: string) {
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, cookieOptions());
}

export function clearRefreshTokenCookie(res: Response) {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    ...cookieOptions(),
    maxAge: undefined,
  });
}

export function readRefreshTokenFromRequest(req: Request) {
  const cookieHeader = req.headers.cookie;

  if (!cookieHeader) {
    return null;
  }

  const cookie = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${REFRESH_COOKIE_NAME}=`));

  if (!cookie) {
    return null;
  }

  const [, rawValue = ""] = cookie.split("=");
  return decodeURIComponent(rawValue);
}
