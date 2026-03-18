import jwt from "jsonwebtoken";
import { Request, Response, NextFunction } from "express";
import { userRepository } from "../modules/User/userRepository.js";
import { isPasswordExpired } from "../utils/passwordPolicy.js";

export async function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return res.status(401).json({ message: "Token not provided" });
  }

  if (!authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Malformed token" });
  }

  const token = authHeader.slice("Bearer ".length);

  if (!token) {
    return res.status(401).json({ message: "Token not provided" });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET as string);
    const userId =
      typeof decoded === "object" && decoded !== null && "sub" in decoded
        ? String(decoded.sub)
        : undefined;
    const issuedAtSeconds =
      typeof decoded === "object" && decoded !== null && "iat" in decoded
        ? Number(decoded.iat)
        : undefined;
    const passwordVersion =
      typeof decoded === "object" && decoded !== null && "pwd" in decoded
        ? Number(decoded.pwd)
        : undefined;

    if (!userId) {
      return res.status(401).json({ message: "Invalid token" });
    }

    // Reloading the user from the database lets the API respect deactivation
    // and role changes even while an older JWT is still structurally valid.
    const user = await userRepository.findById(userId);

    if (!user || !user.active) {
      return res.status(401).json({ message: "Invalid token" });
    }

    if (passwordVersion !== undefined) {
      if (passwordVersion !== user.passwordChangedAt.getTime()) {
        return res.status(401).json({ message: "Invalid token" });
      }
    } else if (
      issuedAtSeconds !== undefined &&
      user.passwordChangedAt.getTime() > (issuedAtSeconds + 1) * 1000
    ) {
      return res.status(401).json({ message: "Invalid token" });
    }

    if (user.mustChangePassword || isPasswordExpired(user.passwordChangedAt)) {
      (req as any).user = user;
      return next();
    }

    (req as any).user = user;

    return next();
  } catch {
    return res.status(401).json({ message: "Invalid token" });
  }
}
