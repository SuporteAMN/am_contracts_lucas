import { prisma } from "../../config/prisma.js";
import type {
  CreateContractAmendmentInput,
  UpdateContractAmendmentInput,
} from "./contractAmendmentSchemas.js";

export const contractAmendmentRepository = {
  async create(contractId: string, data: CreateContractAmendmentInput) {
    return prisma.contractAmendment.create({
      data: {
        contractId,
        amendmentNumber: data.amendmentNumber,
        title: data.title,
        amendmentType: data.amendmentType,
        ...(data.description !== undefined && { description: data.description }),
        ...(data.signedAt !== undefined && { signedAt: new Date(data.signedAt) }),
        ...(data.effectiveDate !== undefined && {
          effectiveDate: new Date(data.effectiveDate),
        }),
        ...(data.notes !== undefined && { notes: data.notes }),
      },
    });
  },

  async findAllByContractId(contractId: string) {
    return prisma.contractAmendment.findMany({
      where: { contractId },
      orderBy: [{ amendmentNumber: "desc" }],
    });
  },

  async findById(id: string) {
    return prisma.contractAmendment.findUnique({
      where: { id },
    });
  },

  async findByContractIdAndAmendmentNumber(
    contractId: string,
    amendmentNumber: number,
  ) {
    return prisma.contractAmendment.findUnique({
      where: {
        contractId_amendmentNumber: {
          contractId,
          amendmentNumber,
        },
      },
    });
  },

  async update(id: string, data: UpdateContractAmendmentInput) {
    return prisma.contractAmendment.update({
      where: { id },
      data: {
        ...(data.amendmentNumber !== undefined && {
          amendmentNumber: data.amendmentNumber,
        }),
        ...(data.title !== undefined && { title: data.title }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.amendmentType !== undefined && {
          amendmentType: data.amendmentType,
        }),
        ...(data.signedAt !== undefined && { signedAt: new Date(data.signedAt) }),
        ...(data.effectiveDate !== undefined && {
          effectiveDate: new Date(data.effectiveDate),
        }),
        ...(data.notes !== undefined && { notes: data.notes }),
      },
    });
  },
};
