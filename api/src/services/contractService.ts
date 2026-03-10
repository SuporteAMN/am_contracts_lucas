import { contractRepository } from "../repositories/contractRepository.js";
import { ContractStatus, ContractType } from "../generated/prisma/enums.js";

type CreateContractInput = {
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

type UpdateContractInput = {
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

function requiresStatusReason(status: ContractStatus) {
  return (
    status === ContractStatus.RESCINDIDO || status === ContractStatus.ANULADO
  );
}

export const contractService = {
  async createContract(data: CreateContractInput) {
    if (data.startDate > data.endDate) {
      throw new Error("startDate cannot be greater than endDate");
    }

    if (
      data.contractType === ContractType.VINCULADO &&
      !data.parentContractId
    ) {
      throw new Error("Linked contracts must have a parentContractId");
    }

    if (data.terminatedAt && data.terminatedAt < data.startDate) {
      throw new Error("terminatedAt cannot be earlier than startDate");
    }

    const existing = await contractRepository.findByContractNumber(
      data.contractNumber,
    );

    if (existing) {
      throw new Error("Contract number already exists");
    }

    const status = data.status ?? ContractStatus.ATIVO;

    if (requiresStatusReason(status) && !data.statusReason?.trim()) {
      throw new Error("statusReason is required for RESCINDIDO or ANULADO");
    }

    return contractRepository.create({
      contractNumber: data.contractNumber,
      title: data.title,
      contractType: data.contractType,
      startDate: data.startDate,
      endDate: data.endDate,
      status,
      ...(data.description !== undefined && {
        description: data.description,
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
    });
  },

  async listContracts() {
    return contractRepository.findAll();
  },

  async getContractById(id: string) {
    const contract = await contractRepository.findById(id);

    if (!contract) {
      throw new Error("Contract not found");
    }

    return contract;
  },

  async updateContract(id: string, data: UpdateContractInput) {
    const existingContract = await contractRepository.findById(id);

    if (!existingContract) {
      throw new Error("Contract not found");
    }

    if (
      data.contractNumber !== undefined &&
      data.contractNumber !== existingContract.contractNumber
    ) {
      const contractWithSameNumber =
        await contractRepository.findByContractNumber(data.contractNumber);

      if (contractWithSameNumber && contractWithSameNumber.id !== id) {
        throw new Error("Contract number already exists");
      }
    }

    const nextStartDate = data.startDate ?? existingContract.startDate;
    const nextEndDate = data.endDate ?? existingContract.endDate;
    const nextContractType = data.contractType ?? existingContract.contractType;
    const nextParentContractId =
      data.parentContractId !== undefined
        ? data.parentContractId
        : existingContract.parentContractId;
    const nextStatus = data.status ?? existingContract.status;
    const nextStatusReason =
      data.statusReason !== undefined
        ? data.statusReason
        : existingContract.statusReason;
    const nextTerminatedAt =
      data.terminatedAt !== undefined
        ? data.terminatedAt
        : existingContract.terminatedAt;

    if (nextStartDate > nextEndDate) {
      throw new Error("startDate cannot be greater than endDate");
    }

    if (nextContractType === ContractType.VINCULADO && !nextParentContractId) {
      throw new Error("Linked contracts must have a parentContractId");
    }

    if (nextTerminatedAt && nextTerminatedAt < nextStartDate) {
      throw new Error("terminatedAt cannot be earlier than startDate");
    }

    if (requiresStatusReason(nextStatus) && !nextStatusReason?.trim()) {
      throw new Error("statusReason is required for RESCINDIDO or ANULADO");
    }

    return contractRepository.update(id, data);
  },
};
