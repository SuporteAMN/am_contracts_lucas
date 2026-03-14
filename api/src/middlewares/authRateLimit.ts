import { NextFunction, Request, Response } from "express";

const AUTH_RATE_LIMIT_WINDOW_MS = Number(
  process.env.AUTH_RATE_LIMIT_WINDOW_MS ?? "60000",
);
const AUTH_RATE_LIMIT_MAX_REQUESTS = Number(
  process.env.AUTH_RATE_LIMIT_MAX_REQUESTS ?? "10",
);

type RateLimitEntry = {
  count: number;
  windowStartedAt: number;
};

const authRateLimitStore = new Map<string, RateLimitEntry>();

function buildKey(req: Request) {
  const forwardedFor = req.headers["x-forwarded-for"];
  const ip =
    typeof forwardedFor === "string"
      ? forwardedFor.split(",")[0]?.trim()
      : req.ip ?? "unknown";

  return `${req.path}:${ip}`;
}

export function authRateLimit(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  // This is a lightweight in-memory guard for single-instance deployments.
  // It reduces noisy brute-force attempts without introducing extra infra.
  const key = buildKey(req);
  const now = Date.now();
  const existingEntry = authRateLimitStore.get(key);

  if (
    !existingEntry ||
    now - existingEntry.windowStartedAt >= AUTH_RATE_LIMIT_WINDOW_MS
  ) {
    authRateLimitStore.set(key, {
      count: 1,
      windowStartedAt: now,
    });

    return next();
  }

  if (existingEntry.count >= AUTH_RATE_LIMIT_MAX_REQUESTS) {
    return res.status(429).json({
      message: "Too many authentication attempts",
    });
  }

  existingEntry.count += 1;
  authRateLimitStore.set(key, existingEntry);

  return next();
}
