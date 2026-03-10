import { Request, Response } from "express";
import { ZodError } from "zod";
import { userService } from "../services/userService.js";
import { createUserSchema } from "../schemas/userSchemas.js";
import { formatZodError } from "../utils/formatZodError.js";
import { handleServiceError } from "../utils/handleServiceError.js";

export const userController = {
  async create(req: Request, res: Response) {
    try {
      const parsedBody = createUserSchema.parse(req.body);

      const user = await userService.createUser({
        name: parsedBody.name,
        email: parsedBody.email,
        password: parsedBody.password,
        ...(parsedBody.role !== undefined && {
          role: parsedBody.role,
        }),
      });

      return res.status(201).json(user);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json(formatZodError(error));
      }

      const { statusCode, body } = handleServiceError(
        error,
        {
          "User already exists": 409,
        },
        400,
      );

      return res.status(statusCode).json(body);
    }
  },

  async listUsers(req: Request, res: Response) {
    try {
      const users = await userService.listUsers();

      return res.status(200).json(users);
    } catch (error) {
      const { statusCode, body } = handleServiceError(error, {}, 500);

      return res.status(statusCode).json(body);
    }
  },
};
