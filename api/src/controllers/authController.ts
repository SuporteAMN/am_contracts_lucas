import { Request, Response } from "express";
import { ZodError } from "zod";
import { userService } from "../services/userService.js";
import { loginSchema } from "../schemas/authSchemas.js";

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
          errors: error.issues.map((issue) => ({
            field: issue.path.join("."),
            message: issue.message,
          })),
        });
      }

      const message =
        error instanceof Error ? error.message : "Internal server error";

      return res.status(401).json({ message });
    }
  },

  async getProfile(req: Request, res: Response) {
    return res.status(200).json({
      message: "Acesso autorizado",
      user: (req as any).user,
    });
  },
};
