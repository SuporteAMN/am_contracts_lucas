import { contractRepository } from "../repositories/contractRepository.js";
import { ContractStatus } from "../generated/prisma/enums.js";

type CreateContractInput = {
  contractNumber: string;
  title: string;
  description?: string | undefined;
  provider: string;
  startDate: Date;
  endDate?: Date | undefined;
  status?: ContractStatus | undefined;
};

type UpdateContractInput = {
  contractNumber?: string | undefined;
  title?: string | undefined;
  description?: string | undefined;
  provider?: string | undefined;
  startDate?: Date | undefined;
  endDate?: Date | undefined;
  status?: ContractStatus | undefined;
};

export const contractService = {
  async createContract(data: CreateContractInput) {
    if (data.endDate !== undefined && data.startDate > data.endDate) {
      throw new Error("startDate cannot be greater than endDate");
    }

    const existing = await contractRepository.findByContractNumber(
      data.contractNumber,
    );

    if (existing) {
      throw new Error("Contract number already exists");
    }

    const status = data.status ?? ContractStatus.DRAFT;

    return contractRepository.create({
      ...data,
      status,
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

      if (contractWithSameNumber) {
        throw new Error("Contract number already exists");
      }
    }

    const nextStartDate = data.startDate ?? existingContract.startDate;
    const nextEndDate = data.endDate ?? existingContract.endDate ?? undefined;

    if (nextEndDate !== undefined && nextStartDate > nextEndDate) {
      throw new Error("startDate cannot be greater than endDate");
    }

    return contractRepository.update(id, data);
  },

  async deleteContract(id: string) {
    const existingContract = await contractRepository.findById(id);

    if (!existingContract) {
      throw new Error("Contract not found");
    }

    return contractRepository.delete(id);
  },
};
