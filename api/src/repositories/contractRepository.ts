import { prisma } from "../config/prisma.js";
import { ContractStatus } from "../generated/prisma/enums.js";

type CreateContractData = {
  contractNumber: string;
  title: string;
  description?: string;
  provider: string;
  startDate: Date;
  endDate: Date;
  status?: ContractStatus;
};

export const contractRepository = {
  async create(data: CreateContractData) {
    return prisma.contract.create({
      data: {
        contractNumber: data.contractNumber,
        title: data.title,
        provider: data.provider,
        startDate: data.startDate,
        endDate: data.endDate,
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
};
