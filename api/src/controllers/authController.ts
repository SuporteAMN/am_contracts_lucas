import { Request, Response } from "express";
import { ZodError } from "zod";
import { userService } from "../services/userService.js";
import { loginSchema } from "../schemas/authSchemas.js";
import { formatZodError } from "../utils/formatZodError.js";
import { handleServiceError } from "../utils/handleServiceError.js";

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
        return res.status(400).json(formatZodError(error));
      }

      const { statusCode, body } = handleServiceError(
        error,
        {
          "Invalid credentials": 401,
        },
        400,
      );

      return res.status(statusCode).json(body);
    }
  },

  async getProfile(req: Request, res: Response) {
    return res.status(200).json({
      message: "Acesso autorizado",
      user: (req as any).user,
    });
  },
};
