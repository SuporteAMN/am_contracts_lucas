import { Request, Response } from "express";
import { ZodError } from "zod";

import { contractService } from "./contractService.js";
import {
  contractIdParamSchema,
  createContractSchema,
  updateContractSchema,
} from "./contractSchemas.js";
import { formatZodError } from "../../utils/formatZodError.js";
import { handleServiceError } from "../../utils/handleServiceError.js";
import { contractReportService } from "./contractReportService.js";

const contractErrorMap = {
  "Contrato não encontrado.": 404,
  "Já existe um contrato com este número.": 409,
  "O número do contrato não pode ser alterado após a criação.": 409,
  "Contrato pai não encontrado.": 404,
  "O contrato pai deve ser um contrato principal.": 400,
  "Certame não encontrado.": 404,
  "Contratos não podem ser vinculados a certames cancelados.": 400,
  "A data de início não pode ser posterior à data de fim.": 400,
  "Contratos vinculados exigem contrato pai.": 400,
  "Contratos principais não podem ter contrato pai.": 400,
  "O contrato não pode ser pai de si mesmo.": 400,
  "A data de encerramento não pode ser anterior à data de início.": 400,
  "O motivo é obrigatório para contratos rescindidos ou anulados.": 400,
  "Parceiro contratante padrão da AMN não encontrado. Cadastre o parceiro institucional antes de criar um contrato principal.":
    409,
};

export const contractController = {
  async suggestNumber(_req: Request, res: Response) {
    try {
      const suggestion = await contractService.suggestNextContractNumber();
      return res.status(200).json(suggestion);
    } catch (error) {
      const handled = handleServiceError(error, contractErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async create(req: Request, res: Response) {
    try {
      const parsedBody = createContractSchema.parse(req.body);
      const actorUserId = (req as any).user.id;

      const contract = await contractService.create(
        {
          contractNumber: parsedBody.contractNumber,
          title: parsedBody.title,
          contractType: parsedBody.contractType,
          startDate: new Date(parsedBody.startDate),
          endDate: new Date(parsedBody.endDate),
          ...(parsedBody.description !== undefined && {
            description: parsedBody.description,
          }),
          ...(parsedBody.signatureDate !== undefined && {
            signatureDate: new Date(parsedBody.signatureDate),
          }),
          ...(parsedBody.status !== undefined && {
            status: parsedBody.status,
          }),
          ...(parsedBody.currentValue !== undefined && {
            currentValue: parsedBody.currentValue,
          }),
          ...(parsedBody.statusReason !== undefined && {
            statusReason: parsedBody.statusReason,
          }),
          ...(parsedBody.terminatedAt !== undefined && {
            terminatedAt: new Date(parsedBody.terminatedAt),
          }),
          ...(parsedBody.procurementProcessId !== undefined && {
            procurementProcessId: parsedBody.procurementProcessId,
          }),
          ...(parsedBody.parentContractId !== undefined && {
            parentContractId: parsedBody.parentContractId,
          }),
          ...(parsedBody.autoRenewal !== undefined && {
            autoRenewal: parsedBody.autoRenewal,
          }),
          ...(parsedBody.paymentTerms !== undefined && {
            paymentTerms: parsedBody.paymentTerms,
          }),
          ...(parsedBody.scopeSummary !== undefined && {
            scopeSummary: parsedBody.scopeSummary,
          }),
          ...(parsedBody.notes !== undefined && {
            notes: parsedBody.notes,
          }),
        },
        actorUserId,
      );

      return res.status(201).json(contract);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Erro de validação",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, contractErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async findAll(_req: Request, res: Response) {
    try {
      const contracts = await contractService.list();
      return res.status(200).json(contracts);
    } catch (error) {
      const handled = handleServiceError(error, contractErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async downloadExpiringWorkbook(_req: Request, res: Response) {
    try {
      const report = await contractReportService.generateExpiringContractsWorkbook();

      res.setHeader("Content-Type", report.contentType);
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${report.fileName}"; filename*=UTF-8''${encodeURIComponent(report.fileName)}`,
      );

      return res.status(200).send(report.buffer);
    } catch (error) {
      const handled = handleServiceError(error, contractErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async findById(req: Request, res: Response) {
    try {
      const { id } = contractIdParamSchema.parse(req.params);

      const contract = await contractService.findById(id);
      return res.status(200).json(contract);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Erro de validação",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, contractErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },

  async update(req: Request, res: Response) {
    try {
      const { id } = contractIdParamSchema.parse(req.params);

      const parsedBody = updateContractSchema.parse(req.body);
      const actorUserId = (req as any).user.id;

      const updateData = {
        ...(parsedBody.title !== undefined && {
          title: parsedBody.title,
        }),
        ...(parsedBody.description !== undefined && {
          description: parsedBody.description,
        }),
        ...(parsedBody.signatureDate !== undefined && {
          signatureDate: new Date(parsedBody.signatureDate),
        }),
        ...(parsedBody.contractType !== undefined && {
          contractType: parsedBody.contractType,
        }),
        ...(parsedBody.status !== undefined && {
          status: parsedBody.status,
        }),
        ...(parsedBody.statusReason !== undefined && {
          statusReason: parsedBody.statusReason,
        }),
        ...(parsedBody.startDate !== undefined && {
          startDate: new Date(parsedBody.startDate),
        }),
        ...(parsedBody.endDate !== undefined && {
          endDate: new Date(parsedBody.endDate),
        }),
        ...(parsedBody.currentValue !== undefined && {
          currentValue: parsedBody.currentValue,
        }),
        ...(parsedBody.terminatedAt !== undefined && {
          terminatedAt:
            parsedBody.terminatedAt === null ? null : new Date(parsedBody.terminatedAt),
        }),
        ...(parsedBody.procurementProcessId !== undefined && {
          procurementProcessId: parsedBody.procurementProcessId,
        }),
        ...(parsedBody.parentContractId !== undefined && {
          parentContractId: parsedBody.parentContractId,
        }),
        ...(parsedBody.autoRenewal !== undefined && {
          autoRenewal: parsedBody.autoRenewal,
        }),
        ...(parsedBody.paymentTerms !== undefined && {
          paymentTerms: parsedBody.paymentTerms,
        }),
        ...(parsedBody.scopeSummary !== undefined && {
          scopeSummary: parsedBody.scopeSummary,
        }),
        ...(parsedBody.notes !== undefined && {
          notes: parsedBody.notes,
        }),
      };

      const contract = await contractService.update(id, updateData, actorUserId);
      return res.status(200).json(contract);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: "Erro de validação",
          errors: formatZodError(error),
        });
      }

      const handled = handleServiceError(error, contractErrorMap, 500);
      return res.status(handled.statusCode).json(handled.body);
    }
  },
};
