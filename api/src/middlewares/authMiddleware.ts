import jwt from "jsonwebtoken";
import { Request, Response, NextFunction } from "express";
import { userRepository } from "../modules/User/userRepository.js";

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

    if (!userId) {
      return res.status(401).json({ message: "Invalid token" });
    }

    // Reloading the user from the database lets the API respect deactivation
    // and role changes even while an older JWT is still structurally valid.
    const user = await userRepository.findById(userId);

    if (!user || !user.active) {
      return res.status(401).json({ message: "Invalid token" });
    }

    (req as any).user = user;

    return next();
  } catch {
    return res.status(401).json({ message: "Invalid token" });
  }
}
