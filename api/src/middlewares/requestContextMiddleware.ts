import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";

export function requestContextMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const requestIdHeader = req.headers["x-request-id"];
  const requestId =
    typeof requestIdHeader === "string" && requestIdHeader.trim().length > 0
      ? requestIdHeader.trim()
      : crypto.randomUUID();

  (req as any).requestId = requestId;
  res.setHeader("x-request-id", requestId);

  next();
}
