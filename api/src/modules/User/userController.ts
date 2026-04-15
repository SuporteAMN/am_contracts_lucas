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
  "Usuário já existente": 409,
  "E-mail já está em uso.": 409,
  "Ja existe um usuário com este e-mail.": 409,
  "Já existe um usuário com este e-mail.": 409,
  "Ja existe um usuario com este e-mail.": 409,
  "Já existe um usuario com este e-mail.": 409,
  "O e-mail informado ja esta em uso.": 409,
  "O e-mail informado já está em uso.": 409,
  "Usuário está inativo.": 403,
  "Usuário não encontrado.": 404,
  "Você não pode desativar o próprio usuário.": 409,
  "Usuário esta inativo.": 403,
  "Usuario esta inativo.": 403,
  "Não foi possível encontrar o usuário.": 404,
  "Nao foi possivel encontrar o usuario.": 404,
  "Não é possível desativar o próprio usuário.": 409,
  "Nao e possivel desativar o proprio usuario.": 409,
  "Ao menos um administrador ativo deve permanecer.": 409,
  "A nova senha deve ser diferente da senha atual.": 409,
  "A nova senha deve ser diferente da senha imediatamente anterior.": 409,
  "A senha deve ter ao menos 8 caracteres e incluir letra maiúscula, número e caractere especial.": 400,
  "A senha deve ter ao menos 8 caracteres e incluir letra maiuscula, numero e caractere especial.": 400,
  "Configuração de e-mail incompleta.": 503,
  "Configuracao de e-mail incompleta.": 503,
};

export const userController = {
  async create(req: Request, res: Response) {
    try {
      const parsedBody = createUserSchema.parse(req.body);
      const actorUserId = (req as any).user.id;

      const user = await userService.create(
        {
          name: parsedBody.name,
          email: parsedBody.email,
          ...(parsedBody.role !== undefined && {
            role: parsedBody.role,
          }),
        },
        actorUserId,
      );

      return res.status(201).json(user);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Erro de validação",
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
      const actorUserId = (req as any).user.id;
      const updateData = {
        ...(parsedBody.name !== undefined && { name: parsedBody.name }),
        ...(parsedBody.email !== undefined && { email: parsedBody.email }),
        ...(parsedBody.role !== undefined && { role: parsedBody.role }),
        ...(parsedBody.active !== undefined && { active: parsedBody.active }),
      };

      const user = await userService.update(id, updateData, actorUserId);

      return res.status(200).json(user);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Erro de validação",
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
      const actorUserId = (req as any).user.id;

      const session = await userService.changePasswordByAdmin(
        id,
        newPassword,
        actorUserId,
      );

      return res.status(200).json(session);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Erro de validação",
          errors: formatZodError(error),
        });
      }

      const { statusCode, body } = handleServiceError(error, userErrorMap, 500);

      return res.status(statusCode).json(body);
    }
  },

  async reissueInitialAccess(req: Request, res: Response) {
    try {
      const { id } = userIdParamsSchema.parse(req.params);
      const actorUserId = (req as any).user.id;

      const result = await userService.reissueInitialAccess(id, actorUserId);

      return res.status(200).json(result);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Erro de validação",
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
      const actorUserId = (req as any).user.id;

      await userService.delete(id, actorUserId);

      return res.status(204).send();
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Erro de validação",
          errors: formatZodError(error),
        });
      }

      const { statusCode, body } = handleServiceError(error, userErrorMap, 500);

      return res.status(statusCode).json(body);
    }
  },
};
