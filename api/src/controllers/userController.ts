import { Request, Response } from "express";
import { ZodError } from "zod";
import { userService } from "../services/userService.js";
import { createUserSchema } from "../schemas/userSchemas.js";

export const userController = {
  async create(req: Request, res: Response) {
    try {
      const parsedBody = createUserSchema.parse(req.body);

      const user = await userService.createUser(parsedBody);

      return res.status(201).json(user);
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

      const statusCode = message === "User already exists" ? 409 : 400;

      return res.status(statusCode).json({ message });
    }
  },

  async listUsers(req: Request, res: Response) {
    try {
      const users = await userService.listUsers();

      return res.status(200).json(users);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Internal server error";

      return res.status(500).json({ message });
    }
  },
};
