import { Request, Response } from "express";
import { ZodError } from "zod";
import { userService } from "../User/userService.js";
import { loginSchema, refreshTokenSchema } from "./authSchemas.js";
import { formatZodError } from "../../utils/formatZodError.js";
import { handleServiceError } from "../../utils/handleServiceError.js";

const authErrorMap = {
  "Invalid credentials": 401,
  "Invalid refresh token": 401,
  "Refresh token expired": 401,
  "User is inactive": 403,
};

export const authController = {
  async login(req: Request, res: Response) {
    try {
      const parsedBody = loginSchema.parse(req.body);

      const result = await userService.login(
        parsedBody.email,
        parsedBody.password,
      );

      return res.status(200).json(result);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const { statusCode, body } = handleServiceError(error, authErrorMap, 500);

      return res.status(statusCode).json(body);
    }
  },

  async getProfile(req: Request, res: Response) {
    return res.status(200).json({
      message: "Access granted",
      user: (req as any).user,
    });
  },

  async refresh(req: Request, res: Response) {
    try {
      const { refreshToken } = refreshTokenSchema.parse(req.body);
      const session = await userService.refreshSession(refreshToken);

      return res.status(200).json(session);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const { statusCode, body } = handleServiceError(error, authErrorMap, 500);
      return res.status(statusCode).json(body);
    }
  },

  async logout(req: Request, res: Response) {
    try {
      const { refreshToken } = refreshTokenSchema.parse(req.body);
      const result = await userService.logout(refreshToken);

      return res.status(200).json(result);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const { statusCode, body } = handleServiceError(error, authErrorMap, 500);
      return res.status(statusCode).json(body);
    }
  },
};
