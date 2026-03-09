import { prisma } from "../config/prisma.js";
import { ContractStatus } from "../generated/prisma/enums.js";

type CreateContractData = {
  contractNumber: string;
  title: string;
  description?: string | undefined;
  provider: string;
  startDate: Date;
  endDate?: Date | undefined;
  status?: ContractStatus | undefined;
};

type UpdateContractData = {
  contractNumber?: string | undefined;
  title?: string | undefined;
  description?: string | undefined;
  provider?: string | undefined;
  startDate?: Date | undefined;
  endDate?: Date | undefined;
  status?: ContractStatus | undefined;
};

export const contractRepository = {
  async create(data: CreateContractData) {
    return prisma.contract.create({
      data: {
        contractNumber: data.contractNumber,
        title: data.title,
        provider: data.provider,
        startDate: data.startDate,
        ...(data.endDate !== undefined && {
          endDate: data.endDate,
        }),
        ...(data.description !== undefined && {
          description: data.description,
        }),
        ...(data.status !== undefined && {
          status: data.status,
        }),
      },
    });
  },

  async findAll() {
    return prisma.contract.findMany({
      orderBy: {
        createdAt: "desc",
      },
    });
  },

  async findById(id: string) {
    return prisma.contract.findUnique({
      where: { id },
    });
  },

  async findByContractNumber(contractNumber: string) {
    return prisma.contract.findUnique({
      where: { contractNumber },
    });
  },

  async update(id: string, data: UpdateContractData) {
    return prisma.contract.update({
      where: { id },
      data: {
        ...(data.contractNumber !== undefined && {
          contractNumber: data.contractNumber,
        }),
        ...(data.title !== undefined && {
          title: data.title,
        }),
        ...(data.description !== undefined && {
          description: data.description,
        }),
        ...(data.provider !== undefined && {
          provider: data.provider,
        }),
        ...(data.startDate !== undefined && {
          startDate: data.startDate,
        }),
        ...(data.endDate !== undefined && {
          endDate: data.endDate,
        }),
        ...(data.status !== undefined && {
          status: data.status,
        }),
      },
    });
  },

  async delete(id: string) {
    return prisma.contract.delete({
      where: { id },
    });
  },
};
