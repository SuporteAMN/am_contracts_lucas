import { Request, Response } from "express";
import { ZodError } from "zod";
import { userService } from "./userService.js";
import { createUserSchema } from "./userSchemas.js";
import { formatZodError } from "../../utils/formatZodError.js";
import { handleServiceError } from "../../utils/handleServiceError.js";

const userErrorMap = {
  "User already exists": 409,
  "User is inactive": 403,
};

export const userController = {
  async create(req: Request, res: Response) {
    try {
      const parsedBody = createUserSchema.parse(req.body);

      const user = await userService.create({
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
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const { statusCode, body } = handleServiceError(error, userErrorMap, 500);

      return res.status(statusCode).json(body);
    }
  },

  async findAll(req: Request, res: Response) {
    try {
      const users = await userService.list();

      return res.status(200).json(users);
    } catch (error) {
      const { statusCode, body } = handleServiceError(error, userErrorMap, 500);

      return res.status(statusCode).json(body);
    }
  },
};
