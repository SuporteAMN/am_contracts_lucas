import { contractRepository } from "../Contract/contractRepository.js";
import { contractAmendmentRepository } from "./contractAmendmentRepository.js";
import type {
  CreateContractAmendmentInput,
  UpdateContractAmendmentInput,
} from "./contractAmendmentSchemas.js";

function validateAmendmentDates(data: {
  signedAt?: Date | null | undefined;
  effectiveDate?: Date | null | undefined;
}) {
  if (data.signedAt && data.effectiveDate && data.effectiveDate < data.signedAt) {
    throw new Error("effectiveDate cannot be earlier than signedAt");
  }
}

export const contractAmendmentService = {
  async create(contractId: string, data: CreateContractAmendmentInput) {
    const contract = await contractRepository.findById(contractId);

    if (!contract) {
      throw new Error("Contract not found");
    }

    const existingAmendment =
      await contractAmendmentRepository.findByContractIdAndAmendmentNumber(
        contractId,
        data.amendmentNumber,
      );

    if (existingAmendment) {
      throw new Error("Contract amendment number already exists");
    }

    validateAmendmentDates({
      signedAt: data.signedAt !== undefined ? new Date(data.signedAt) : undefined,
      effectiveDate:
        data.effectiveDate !== undefined
          ? new Date(data.effectiveDate)
          : undefined,
    });

    return contractAmendmentRepository.create(contractId, data);
  },

  async listByContractId(contractId: string) {
    const contract = await contractRepository.findById(contractId);

    if (!contract) {
      throw new Error("Contract not found");
    }

    return contractAmendmentRepository.findAllByContractId(contractId);
  },

  async findById(contractId: string, amendmentId: string) {
    const contract = await contractRepository.findById(contractId);

    if (!contract) {
      throw new Error("Contract not found");
    }

    const amendment = await contractAmendmentRepository.findById(amendmentId);

    if (!amendment || amendment.contractId !== contractId) {
      throw new Error("Contract amendment not found");
    }

    return amendment;
  },

  async update(
    contractId: string,
    amendmentId: string,
    data: UpdateContractAmendmentInput,
  ) {
    const amendment = await this.findById(contractId, amendmentId);

    if (
      data.amendmentNumber !== undefined &&
      data.amendmentNumber !== amendment.amendmentNumber
    ) {
      const amendmentWithSameNumber =
        await contractAmendmentRepository.findByContractIdAndAmendmentNumber(
          contractId,
          data.amendmentNumber,
        );

      if (amendmentWithSameNumber && amendmentWithSameNumber.id !== amendmentId) {
        throw new Error("Contract amendment number already exists");
      }
    }

    validateAmendmentDates({
      signedAt:
        data.signedAt !== undefined ? new Date(data.signedAt) : amendment.signedAt,
      effectiveDate:
        data.effectiveDate !== undefined
          ? new Date(data.effectiveDate)
          : amendment.effectiveDate,
    });

    return contractAmendmentRepository.update(amendmentId, data);
  },
};
