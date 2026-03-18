import { contractRepository } from "../Contract/contractRepository.js";
import { contractEventRepository } from "./contractEventRepository.js";

export const contractEventService = {
  async listByContractId(contractId: string) {
    const contract = await contractRepository.findById(contractId);

    if (!contract) {
      throw new Error("Contract not found");
    }

    return contractEventRepository.findAllByContractId(contractId);
  },
};
