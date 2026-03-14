import { NextFunction, Request, Response } from "express";
import { isPasswordExpired } from "../utils/passwordPolicy.js";

export function requireUpToDatePassword(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const user = (req as any).user;

  if (!user) {
    return res.status(401).json({ message: "Invalid token" });
  }

  // Password rotation is enforced before business routes so users only need
  // the auth endpoints to recover access.
  if (user.mustChangePassword || isPasswordExpired(user.passwordChangedAt)) {
    return res.status(403).json({
      message: "Password change required",
    });
  }

  return next();
}
