import { prisma } from "../../config/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type {
  UpdateContractAmendmentInput,
} from "./contractAmendmentSchemas.js";

const amendmentInclude = {
  adjusts: {
    orderBy: [{ createdAt: "asc" as const }, { id: "asc" as const }],
  },
  documents: {
    orderBy: [{ uploadedAt: "desc" as const }, { createdAt: "desc" as const }],
  },
} satisfies Prisma.AmendmentInclude;

export const contractAmendmentRepository = {
  amendmentInclude,

  async findAllByContractId(contractId: string) {
    return prisma.amendment.findMany({
      where: { contractId },
      include: amendmentInclude,
      orderBy: [{ amendmentNumber: "desc" }, { createdAt: "desc" }],
    });
  },

  async findById(id: string) {
    return prisma.amendment.findUnique({
      where: { id },
      include: amendmentInclude,
    });
  },

  async findByContractIdAndAmendmentNumber(
    contractId: string,
    amendmentNumber: number,
  ) {
    return prisma.amendment.findUnique({
      where: {
        contractId_amendmentNumber: {
          contractId,
          amendmentNumber,
        },
      },
      include: amendmentInclude,
    });
  },

  async updateMetadata(id: string, data: UpdateContractAmendmentInput) {
    return prisma.amendment.update({
      where: { id },
      data: {
        ...(data.amendmentNumber !== undefined && {
          amendmentNumber: data.amendmentNumber,
        }),
        ...(data.title !== undefined && {
          title: data.title,
        }),
        ...(data.type !== undefined && {
          type: data.type,
        }),
        ...(data.effectiveDate !== undefined && {
          effectiveDate: new Date(data.effectiveDate),
        }),
        ...(data.signatureDate !== undefined && {
          signatureDate: new Date(data.signatureDate),
        }),
        ...(data.description !== undefined && {
          description: data.description,
        }),
        ...(data.notes !== undefined && {
          notes: data.notes,
        }),
      },
      include: amendmentInclude,
    });
  },
};
