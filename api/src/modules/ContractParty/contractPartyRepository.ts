import { prisma } from "../../config/prisma.js";
import type {
  CreateContractPartyInput,
  UpdateContractPartyInput,
} from "./contractPartySchemas.js";

export const contractPartyRepository = {
  async create(contractId: string, data: CreateContractPartyInput) {
    return prisma.contractParty.create({
      data: {
        contractId,
        partnerId: data.partnerId,
        role: data.role,
        ...(data.isPrimary !== undefined && { isPrimary: data.isPrimary }),
        ...(data.signOrder !== undefined && { signOrder: data.signOrder }),
      },
      include: {
        partner: true,
      },
    });
  },

  async findAllByContractId(contractId: string) {
    return prisma.contractParty.findMany({
      where: { contractId },
      include: {
        partner: true,
      },
      orderBy: [
        { isPrimary: "desc" },
        { signOrder: "asc" },
        { createdAt: "asc" },
      ],
    });
  },

  async findById(id: string) {
    return prisma.contractParty.findUnique({
      where: { id },
      include: {
        partner: true,
      },
    });
  },

  async findByContractAndPartnerAndRole(
    contractId: string,
    partnerId: string,
    role: CreateContractPartyInput["role"],
  ) {
    return prisma.contractParty.findFirst({
      where: {
        contractId,
        partnerId,
        role,
      },
    });
  },

  async findPrimaryByContractId(contractId: string) {
    return prisma.contractParty.findFirst({
      where: {
        contractId,
        isPrimary: true,
      },
    });
  },

  async countByContractId(contractId: string) {
    return prisma.contractParty.count({
      where: { contractId },
    });
  },

  async deleteById(id: string) {
    return prisma.contractParty.delete({
      where: { id },
    });
  },

  async updateById(id: string, data: UpdateContractPartyInput) {
    return prisma.contractParty.update({
      where: { id },
      data: {
        ...(data.partnerId !== undefined && { partnerId: data.partnerId }),
        ...(data.role !== undefined && { role: data.role }),
        ...(data.isPrimary !== undefined && { isPrimary: data.isPrimary }),
        ...(data.signOrder !== undefined && { signOrder: data.signOrder }),
      },
      include: {
        partner: true,
      },
    });
  },
};
