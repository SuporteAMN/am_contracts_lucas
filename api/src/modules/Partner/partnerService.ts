import { auditLogRepository } from "../AuditLog/auditLogRepository.js";
import {
  AuditAction,
  AuditEntityType,
} from "../../generated/prisma/enums.js";
import { partnerRepository } from "./partnerRepository.js";
import type {
  CreatePartnerInput,
  ListPartnersQuery,
  UpdatePartnerInput,
} from "./partnerSchemas.js";

export const partnerService = {
  async create(data: CreatePartnerInput, actorUserId: string) {
    if (data.cnpj) {
      const existingPartner = await partnerRepository.findByCnpj(data.cnpj);

      if (existingPartner) {
        throw new Error("Já existe um parceiro com este CNPJ.");
      }
    }

    const partner = await partnerRepository.create(data);

    await auditLogRepository.create({
      entityType: AuditEntityType.PARTNER,
      entityId: partner.id,
      action: AuditAction.CREATE,
      userId: actorUserId,
      description: "Partner created",
      changes: partner,
    });

    return partner;
  },

  async list(filters?: ListPartnersQuery) {
    return partnerRepository.findAll(filters);
  },

  async findById(id: string) {
    const partner = await partnerRepository.findById(id);

    if (!partner) {
      throw new Error("Parceiro não encontrado.");
    }

    return partner;
  },

  async update(id: string, data: UpdatePartnerInput, actorUserId: string) {
    const partner = await partnerRepository.findById(id);

    if (!partner) {
      throw new Error("Parceiro não encontrado.");
    }

    const contractLinksCount = await partnerRepository.countContractLinks(id);

    if (data.cnpj && data.cnpj !== partner.cnpj) {
      const partnerWithSameCnpj = await partnerRepository.findByCnpj(data.cnpj);

      if (partnerWithSameCnpj && partnerWithSameCnpj.id !== id) {
        throw new Error("Já existe um parceiro com este CNPJ.");
      }
    }

    if (contractLinksCount > 0) {
      if (data.name !== undefined && data.name !== partner.name) {
        throw new Error("O nome não pode ser alterado após vínculo contratual.");
      }

      if (data.type !== undefined && data.type !== partner.type) {
        throw new Error("O tipo não pode ser alterado após vínculo contratual.");
      }

      if (
        data.cnpj !== undefined &&
        partner.cnpj !== null &&
        data.cnpj !== partner.cnpj
      ) {
        throw new Error("O CNPJ não pode ser alterado após vínculo contratual.");
      }
    }

    const updatedPartner = await partnerRepository.update(id, data);

    await auditLogRepository.create({
      entityType: AuditEntityType.PARTNER,
      entityId: updatedPartner.id,
      action: AuditAction.UPDATE,
      userId: actorUserId,
      description: "Partner updated",
      changes: {
        previous: partner,
        current: updatedPartner,
      },
    });

    return updatedPartner;
  },
};
