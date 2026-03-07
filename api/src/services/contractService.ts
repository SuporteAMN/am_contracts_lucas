import { contractRepository } from "../repositories/contractRepository.js";
import { ContractStatus } from "../generated/prisma/enums.js";

type CreateContractInput = {
  contractNumber: string;
  title: string;
  description?: string;
  provider: string;
  startDate: Date;
  endDate: Date;
  status?: ContractStatus;
};

export const contractService = {
  async createContract(data: CreateContractInput) {
    // validação de datas
    if (data.startDate > data.endDate) {
      throw new Error("startDate cannot be greater than endDate");
    }

    // verificar duplicidade de número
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
};
