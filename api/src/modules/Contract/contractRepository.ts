import { prisma } from "../../config/prisma.js";
import {
  ContractPartyRole,
  ContractStatus,
  ContractType,
} from "../../generated/prisma/enums.js";

type CreateContractData = {
  contractNumber: string;
  title: string;
  description?: string;
  contractType: ContractType;
  startDate: Date;
  endDate: Date;
  status?: ContractStatus;
  statusReason?: string;
  terminatedAt?: Date;
  procurementProcessId?: string;
  parentContractId?: string;
  notes?: string;
};

type UpdateContractData = {
  contractNumber?: string;
  title?: string;
  description?: string;
  contractType?: ContractType;
  startDate?: Date;
  endDate?: Date;
  status?: ContractStatus;
  statusReason?: string;
  terminatedAt?: Date;
  procurementProcessId?: string | null;
  parentContractId?: string | null;
  notes?: string;
};

export const contractRepository = {
  async findDefaultContractingPartner() {
    const defaultPartnerName =
      process.env.DEFAULT_CONTRACTING_PARTNER_NAME ??
      "Associação Abrigo do Marinheiro - AMN";

    return prisma.partner.findFirst({
      where: {
        active: true,
        name: defaultPartnerName,
      },
      orderBy: [{ createdAt: "asc" }],
    });
  },

  async create(data: CreateContractData) {
    return prisma.contract.create({
      data: {
        contractNumber: data.contractNumber,
        title: data.title,
        contractType: data.contractType,
        startDate: data.startDate,
        endDate: data.endDate,
        ...(data.description !== undefined && {
          description: data.description,
        }),
        ...(data.status !== undefined && {
          status: data.status,
        }),
        ...(data.statusReason !== undefined && {
          statusReason: data.statusReason,
        }),
        ...(data.terminatedAt !== undefined && {
          terminatedAt: data.terminatedAt,
        }),
        ...(data.procurementProcessId !== undefined && {
          procurementProcessId: data.procurementProcessId,
        }),
        ...(data.parentContractId !== undefined && {
          parentContractId: data.parentContractId,
        }),
        ...(data.notes !== undefined && {
          notes: data.notes,
        }),
      },
    });
  },

  async createWithDefaultContractingParty(
    data: CreateContractData,
    defaultPartnerId: string,
  ) {
    return prisma.$transaction(async (tx) => {
      const contract = await tx.contract.create({
        data: {
          contractNumber: data.contractNumber,
          title: data.title,
          contractType: data.contractType,
          startDate: data.startDate,
          endDate: data.endDate,
          ...(data.description !== undefined && {
            description: data.description,
          }),
          ...(data.status !== undefined && {
            status: data.status,
          }),
          ...(data.statusReason !== undefined && {
            statusReason: data.statusReason,
          }),
          ...(data.terminatedAt !== undefined && {
            terminatedAt: data.terminatedAt,
          }),
          ...(data.procurementProcessId !== undefined && {
            procurementProcessId: data.procurementProcessId,
          }),
          ...(data.parentContractId !== undefined && {
            parentContractId: data.parentContractId,
          }),
          ...(data.notes !== undefined && {
            notes: data.notes,
          }),
        },
      });

      await tx.contractParty.create({
        data: {
          contractId: contract.id,
          partnerId: defaultPartnerId,
          role: ContractPartyRole.CONTRATANTE,
          isPrimary: true,
          signOrder: 1,
        },
      });

      return contract;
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

  async findProcurementProcessById(id: string) {
    return prisma.procurementProcess.findUnique({
      where: { id },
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
        ...(data.contractType !== undefined && {
          contractType: data.contractType,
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
        ...(data.statusReason !== undefined && {
          statusReason: data.statusReason,
        }),
        ...(data.terminatedAt !== undefined && {
          terminatedAt: data.terminatedAt,
        }),
        ...(data.procurementProcessId !== undefined && {
          procurementProcessId: data.procurementProcessId,
        }),
        ...(data.parentContractId !== undefined && {
          parentContractId: data.parentContractId,
        }),
        ...(data.notes !== undefined && {
          notes: data.notes,
        }),
      },
    });
  },
};
