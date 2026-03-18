import { NextFunction, Request, Response } from "express";

const ARTIFACT_RATE_LIMIT_WINDOW_MS = Number(
  process.env.ARTIFACT_RATE_LIMIT_WINDOW_MS ?? "60000",
);
const ARTIFACT_RATE_LIMIT_MAX_REQUESTS = Number(
  process.env.ARTIFACT_RATE_LIMIT_MAX_REQUESTS ?? "30",
);

type RateLimitEntry = {
  count: number;
  windowStartedAt: number;
};

const artifactRateLimitStore = new Map<string, RateLimitEntry>();

function buildKey(req: Request) {
  const ip = req.ip ?? req.socket.remoteAddress ?? "unknown";
  const userId = (req as any).user?.id ?? "anonymous";
  return `${req.path}:${userId}:${ip}`;
}

export function artifactRateLimit(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const key = buildKey(req);
  const now = Date.now();
  const existingEntry = artifactRateLimitStore.get(key);

  if (
    !existingEntry ||
    now - existingEntry.windowStartedAt >= ARTIFACT_RATE_LIMIT_WINDOW_MS
  ) {
    artifactRateLimitStore.set(key, {
      count: 1,
      windowStartedAt: now,
    });
    return next();
  }

  if (existingEntry.count >= ARTIFACT_RATE_LIMIT_MAX_REQUESTS) {
    return res.status(429).json({
      message: "Too many artifact requests",
    });
  }

  existingEntry.count += 1;
  artifactRateLimitStore.set(key, existingEntry);

  return next();
}
