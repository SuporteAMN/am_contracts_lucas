import { Request, Response } from "express";
import { ZodError } from "zod";

import { productService } from "./productService.js";
import {
  createProductSchema,
  productIdParamSchema,
  updateProductSchema,
} from "./productSchemas.js";
import { formatZodError } from "../../utils/formatZodError.js";
import { handleServiceError } from "../../utils/handleServiceError.js";

const productErrorMap = {
  "Serviço não encontrado.": 404,
  "Já existe um serviço com este nome.": 409,
  "O nome do serviço não pode ser alterado após vínculo contratual.":
    409,
  "A categoria do serviço não pode ser alterada após vínculo contratual.":
    409,
};

export const productController = {
  async create(req: Request, res: Response) {
    try {
      const data = createProductSchema.parse(req.body);
      const actorUserId = (req as any).user.id;
      const product = await productService.create(data, actorUserId);

      return res.status(201).json(product);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Erro de validação",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, productErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async findAll(_req: Request, res: Response) {
    try {
      const products = await productService.list();
      return res.status(200).json(products);
    } catch (error) {
      const handled = handleServiceError(error, productErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async findById(req: Request, res: Response) {
    try {
      const { id } = productIdParamSchema.parse(req.params);
      const product = await productService.findById(id);

      return res.status(200).json(product);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Erro de validação",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, productErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async update(req: Request, res: Response) {
    try {
      const { id } = productIdParamSchema.parse(req.params);
      const data = updateProductSchema.parse(req.body);
      const actorUserId = (req as any).user.id;
      const product = await productService.update(id, data, actorUserId);

      return res.status(200).json(product);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Erro de validação",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, productErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },
};
