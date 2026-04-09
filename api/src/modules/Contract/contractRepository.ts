import { prisma } from "../../config/prisma.js";
import { Prisma } from "../../generated/prisma/client.js";
import {
  ContractPartyRole,
  ContractStatus,
  ContractType,
} from "../../generated/prisma/enums.js";

type CreateContractData = {
  contractNumber: string;
  title: string;
  description?: string;
  signatureDate?: Date;
  contractType: ContractType;
  startDate: Date;
  endDate: Date;
  currentValue?: number;
  status?: ContractStatus;
  statusReason?: string | null;
  autoRenewal?: boolean;
  paymentTerms?: string;
  scopeSummary?: string;
  terminatedAt?: Date | null;
  procurementProcessId?: string;
  parentContractId?: string;
  notes?: string;
};

type UpdateContractData = {
  contractNumber?: string;
  title?: string;
  description?: string;
  signatureDate?: Date;
  contractType?: ContractType;
  startDate?: Date;
  endDate?: Date;
  currentValue?: number;
  status?: ContractStatus;
  statusReason?: string | null;
  autoRenewal?: boolean;
  paymentTerms?: string;
  scopeSummary?: string;
  terminatedAt?: Date | null;
  procurementProcessId?: string | null;
  parentContractId?: string | null;
  notes?: string;
};

function mapCurrentValue(currentValue: number) {
  return new Prisma.Decimal(currentValue);
}

export const contractRepository = {
  async findAllContractNumbers() {
    const contracts = await prisma.contract.findMany({
      select: {
        contractNumber: true,
      },
    });

    return contracts.map((contract) => contract.contractNumber);
  },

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
    const createData: Prisma.ContractUncheckedCreateInput = {
      contractNumber: data.contractNumber,
      title: data.title,
      contractType: data.contractType,
      startDate: data.startDate,
      endDate: data.endDate,
    };

    if (data.description !== undefined) createData.description = data.description;
    if (data.signatureDate !== undefined) createData.signatureDate = data.signatureDate;
    if (data.currentValue !== undefined) {
      createData.currentValue = mapCurrentValue(data.currentValue);
    }
    if (data.status !== undefined) createData.status = data.status;
    if (data.statusReason !== undefined) createData.statusReason = data.statusReason;
    if (data.autoRenewal !== undefined) createData.autoRenewal = data.autoRenewal;
    if (data.paymentTerms !== undefined) createData.paymentTerms = data.paymentTerms;
    if (data.scopeSummary !== undefined) createData.scopeSummary = data.scopeSummary;
    if (data.terminatedAt !== undefined) createData.terminatedAt = data.terminatedAt;
    if (data.procurementProcessId !== undefined) {
      createData.procurementProcessId = data.procurementProcessId;
    }
    if (data.parentContractId !== undefined) {
      createData.parentContractId = data.parentContractId;
    }
    if (data.notes !== undefined) createData.notes = data.notes;

    return prisma.contract.create({
      data: createData,
    });
  },

  async createWithDefaultContractingParty(
    data: CreateContractData,
    defaultPartnerId: string,
  ) {
    return prisma.$transaction(async (tx) => {
      const createData: Prisma.ContractUncheckedCreateInput = {
        contractNumber: data.contractNumber,
        title: data.title,
        contractType: data.contractType,
        startDate: data.startDate,
        endDate: data.endDate,
      };

      if (data.description !== undefined) createData.description = data.description;
      if (data.signatureDate !== undefined) createData.signatureDate = data.signatureDate;
      if (data.currentValue !== undefined) {
        createData.currentValue = mapCurrentValue(data.currentValue);
      }
      if (data.status !== undefined) createData.status = data.status;
      if (data.statusReason !== undefined) createData.statusReason = data.statusReason;
      if (data.autoRenewal !== undefined) createData.autoRenewal = data.autoRenewal;
      if (data.paymentTerms !== undefined) createData.paymentTerms = data.paymentTerms;
      if (data.scopeSummary !== undefined) createData.scopeSummary = data.scopeSummary;
      if (data.terminatedAt !== undefined) createData.terminatedAt = data.terminatedAt;
      if (data.procurementProcessId !== undefined) {
        createData.procurementProcessId = data.procurementProcessId;
      }
      if (data.parentContractId !== undefined) {
        createData.parentContractId = data.parentContractId;
      }
      if (data.notes !== undefined) createData.notes = data.notes;

      const contract = await tx.contract.create({
        data: createData,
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
    const contracts = await prisma.contract.findMany({
      include: {
        _count: {
          select: {
            amendments: true,
          },
        },
        parties: {
          where: {
            role: ContractPartyRole.CONTRATADO,
          },
          include: {
            partner: true,
          },
          orderBy: [
            { isPrimary: "desc" },
            { signOrder: "asc" },
            { createdAt: "asc" },
          ],
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return contracts.map((contract) => ({
      ...contract,
      contractedPartyName: contract.parties[0]?.partner.name ?? null,
      amendmentCount: contract._count.amendments,
    }));
  },

  async findActiveOrSuspendedContracts() {
    return prisma.contract.findMany({
      where: {
        contractType: ContractType.PRINCIPAL,
        status: {
          in: [ContractStatus.ATIVO, ContractStatus.SUSPENSO],
        },
      },
      include: {
        parties: {
          where: {
            role: ContractPartyRole.CONTRATADO,
          },
          include: {
            partner: true,
          },
          orderBy: [
            { isPrimary: "desc" },
            { signOrder: "asc" },
            { createdAt: "asc" },
          ],
        },
      },
      orderBy: {
        endDate: "asc",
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
    const updateData: Prisma.ContractUncheckedUpdateInput = {};

    if (data.contractNumber !== undefined) updateData.contractNumber = data.contractNumber;
    if (data.title !== undefined) updateData.title = data.title;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.signatureDate !== undefined) updateData.signatureDate = data.signatureDate;
    if (data.contractType !== undefined) updateData.contractType = data.contractType;
    if (data.startDate !== undefined) updateData.startDate = data.startDate;
    if (data.endDate !== undefined) updateData.endDate = data.endDate;
    if (data.currentValue !== undefined) {
      updateData.currentValue = mapCurrentValue(data.currentValue);
    }
    if (data.status !== undefined) updateData.status = data.status;
    if (data.statusReason !== undefined) updateData.statusReason = data.statusReason;
    if (data.autoRenewal !== undefined) updateData.autoRenewal = data.autoRenewal;
    if (data.paymentTerms !== undefined) updateData.paymentTerms = data.paymentTerms;
    if (data.scopeSummary !== undefined) updateData.scopeSummary = data.scopeSummary;
    if (data.terminatedAt !== undefined) updateData.terminatedAt = data.terminatedAt;
    if (data.procurementProcessId !== undefined) {
      updateData.procurementProcessId = data.procurementProcessId;
    }
    if (data.parentContractId !== undefined) {
      updateData.parentContractId = data.parentContractId;
    }
    if (data.notes !== undefined) updateData.notes = data.notes;

    return prisma.contract.update({
      where: { id },
      data: updateData,
    });
  },
};
