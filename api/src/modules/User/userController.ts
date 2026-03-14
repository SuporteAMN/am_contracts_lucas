import { Request, Response } from "express";
import { ZodError } from "zod";
import { userService } from "./userService.js";
import {
  createUserSchema,
  updateUserSchema,
  updateUserPasswordSchema,
  userIdParamsSchema,
} from "./userSchemas.js";
import { formatZodError } from "../../utils/formatZodError.js";
import { handleServiceError } from "../../utils/handleServiceError.js";

const userErrorMap = {
  "User already exists": 409,
  "Email already in use": 409,
  "User is inactive": 403,
  "User not found": 404,
  "New password must be different from the current password": 409,
  "New password must be different from the immediately previous password": 409,
  "Password must be at least 8 characters long and include an uppercase letter, a number, and a special character":
    400,
};

export const userController = {
  async create(req: Request, res: Response) {
    try {
      const parsedBody = createUserSchema.parse(req.body);

      const user = await userService.create({
        name: parsedBody.name,
        email: parsedBody.email,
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

  async update(req: Request, res: Response) {
    try {
      const { id } = userIdParamsSchema.parse(req.params);
      const parsedBody = updateUserSchema.parse(req.body);
      const updateData = {
        ...(parsedBody.name !== undefined && { name: parsedBody.name }),
        ...(parsedBody.email !== undefined && { email: parsedBody.email }),
        ...(parsedBody.role !== undefined && { role: parsedBody.role }),
        ...(parsedBody.active !== undefined && { active: parsedBody.active }),
      };

      const user = await userService.update(id, updateData);

      return res.status(200).json(user);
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

  async updatePassword(req: Request, res: Response) {
    try {
      const { id } = userIdParamsSchema.parse(req.params);
      const { newPassword } = updateUserPasswordSchema.parse(req.body);

      const session = await userService.changePasswordByAdmin(id, newPassword);

      return res.status(200).json(session);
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

  async delete(req: Request, res: Response) {
    try {
      const { id } = userIdParamsSchema.parse(req.params);

      await userService.delete(id);

      return res.status(204).send();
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
};
