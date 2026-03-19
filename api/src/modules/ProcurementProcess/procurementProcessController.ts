import { Request, Response } from "express";
import { ZodError } from "zod";
import { procurementProcessService } from "./procurementProcessService.js";
import {
  createProcurementProcessSchema,
  procurementProcessIdParamSchema,
  updateProcurementProcessSchema,
} from "./procurementProcessSchemas.js";
import { formatZodError } from "../../utils/formatZodError.js";
import { handleServiceError } from "../../utils/handleServiceError.js";

const procurementProcessErrorMap = {
  "Certame não encontrado.": 404,
  "Já existe um certame com este número.": 409,
  "A data de abertura não pode ser anterior à publicação.": 400,
  "A data de aprovação não pode ser anterior à abertura.": 400,
  "Transição de status do certame inválida.": 400,
  "A data de publicação é obrigatória para o status atual.": 400,
  "A data de abertura é obrigatória para o status atual.": 400,
  "A data de aprovação é obrigatória para o status atual.": 400,
  "O número não pode ser alterado após o status Aberto.": 400,
  "A modalidade não pode ser alterada após o status Aberto.": 400,
  "A data de publicação não pode ser alterada após o status Aberto.": 400,
  "A data de abertura não pode ser alterada após o status Em avaliação.": 400,
  "A data de aprovação só pode ser alterada no status Aprovado.": 400,
};

export const procurementProcessController = {
  async create(req: Request, res: Response) {
    try {
      const actorUserId = (req as Request & { user: { id: string } }).user.id;
      const data = createProcurementProcessSchema.parse(req.body);
      const process = await procurementProcessService.create(data, actorUserId);

      return res.status(201).json(process);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Erro de validação",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, procurementProcessErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async findAll(_req: Request, res: Response) {
    try {
      const processes = await procurementProcessService.list();
      return res.status(200).json(processes);
    } catch (error) {
      const handled = handleServiceError(error, procurementProcessErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async findById(req: Request, res: Response) {
    try {
      const { id } = procurementProcessIdParamSchema.parse(req.params);
      const process = await procurementProcessService.findById(id);

      return res.status(200).json(process);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Erro de validação",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, procurementProcessErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async update(req: Request, res: Response) {
    try {
      const actorUserId = (req as Request & { user: { id: string } }).user.id;
      const { id } = procurementProcessIdParamSchema.parse(req.params);
      const data = updateProcurementProcessSchema.parse(req.body);
      const process = await procurementProcessService.update(id, data, actorUserId);

      return res.status(200).json(process);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Erro de validação",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, procurementProcessErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },
};
