import { Request, Response } from "express";
import { ZodError } from "zod";

import { contractProductService } from "./contractProductService.js";
import {
  addContractProductSchema,
  contractIdParamSchema,
  removeContractProductParamsSchema,
} from "./contractProductSchemas.js";
import { formatZodError } from "../../utils/formatZodError.js";
import { handleServiceError } from "../../utils/handleServiceError.js";

const contractProductErrorMap = {
  "Contract not found": 404,
  "Product not found": 404,
  "Product is inactive": 409,
  "Product already linked to this contract": 409,
  "Contract product link not found": 404,
};

export const contractProductController = {
  async create(req: Request, res: Response) {
    try {
      const { id } = contractIdParamSchema.parse(req.params);
      const { productId } = addContractProductSchema.parse(req.body);

      const contractProduct = await contractProductService.create(
        id,
        productId,
      );

      return res.status(201).json(contractProduct);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, contractProductErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async findByContractId(req: Request, res: Response) {
    try {
      const { id } = contractIdParamSchema.parse(req.params);
      const contractProducts =
        await contractProductService.listByContractId(id);

      return res.status(200).json(contractProducts);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, contractProductErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async delete(req: Request, res: Response) {
    try {
      const { id, productId } = removeContractProductParamsSchema.parse(
        req.params,
      );

      await contractProductService.delete(id, productId);

      return res.status(200).json({
        message: "Product unlinked from contract successfully",
      });
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, contractProductErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },
};
