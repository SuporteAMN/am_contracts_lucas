import { prisma } from "../../config/prisma.js";
import {
  ContractEventType,
  ReferenceType,
} from "../../generated/prisma/enums.js";

type CreateContractEventData = {
  contractId: string;
  type: ContractEventType;
  referenceType: ReferenceType;
  referenceId?: string;
  description: string;
};

export const contractEventRepository = {
  async create(data: CreateContractEventData) {
    return prisma.contractEvent.create({
      data: {
        contractId: data.contractId,
        type: data.type,
        referenceType: data.referenceType,
        ...(data.referenceId !== undefined && {
          referenceId: data.referenceId,
        }),
        description: data.description,
      },
    });
  },

  async createMany(data: CreateContractEventData[]) {
    if (data.length === 0) {
      return { count: 0 };
    }

    return prisma.contractEvent.createMany({
      data: data.map((item) => {
        const row = {
          contractId: item.contractId,
          type: item.type,
          referenceType: item.referenceType,
          referenceId: item.referenceId ?? null,
          description: item.description,
        };

        return row;
      }),
    });
  },

  async findAllByContractId(contractId: string) {
    return prisma.contractEvent.findMany({
      where: { contractId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
  },
};
