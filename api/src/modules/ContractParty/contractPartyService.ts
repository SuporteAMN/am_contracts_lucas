import { ContractPartyRole } from "../../generated/prisma/enums.js";
import { contractRepository } from "../Contract/contractRepository.js";
import { partnerRepository } from "../Partner/partnerRepository.js";
import { contractPartyRepository } from "./contractPartyRepository.js";
import type {
  CreateContractPartyInput,
  UpdateContractPartyInput,
} from "./contractPartySchemas.js";

const PRIMARY_ALLOWED_ROLES: ContractPartyRole[] = [
  ContractPartyRole.CONTRATANTE,
  ContractPartyRole.ESTIPULANTE,
];

export const contractPartyService = {
  async create(
    contractId: string,
    data: CreateContractPartyInput,
  ) {
    const contract = await contractRepository.findById(contractId);

    if (!contract) {
      throw new Error("Contract not found");
    }

    const partner = await partnerRepository.findById(data.partnerId);

    if (!partner) {
      throw new Error("Partner not found");
    }

    if (!partner.active) {
      throw new Error("Partner is inactive");
    }

    const duplicated =
      await contractPartyRepository.findByContractAndPartnerAndRole(
        contractId,
        data.partnerId,
        data.role,
      );

    if (duplicated) {
      throw new Error("Contract party already exists");
    }

    if (data.isPrimary === true && !PRIMARY_ALLOWED_ROLES.includes(data.role)) {
      throw new Error("Role cannot be primary");
    }

    if (data.isPrimary === true) {
      const existingPrimary =
        await contractPartyRepository.findPrimaryByContractId(contractId);

      if (existingPrimary) {
        throw new Error("Primary contract party already exists");
      }
    }

    return contractPartyRepository.create(contractId, data);
  },

  async listByContractId(contractId: string) {
    const contract = await contractRepository.findById(contractId);

    if (!contract) {
      throw new Error("Contract not found");
    }

    return contractPartyRepository.findAllByContractId(contractId);
  },

  async delete(contractId: string, partyId: string) {
    const contract = await contractRepository.findById(contractId);

    if (!contract) {
      throw new Error("Contract not found");
    }

    const party = await contractPartyRepository.findById(partyId);

    if (!party || party.contractId !== contractId) {
      throw new Error("Contract party not found");
    }

    const currentCount =
      await contractPartyRepository.countByContractId(contractId);

    if (currentCount <= 2) {
      throw new Error("Contract must keep at least 2 parties");
    }

    await contractPartyRepository.deleteById(partyId);

    return {
      message: "Contract party deleted successfully",
    };
  },

  async update(contractId: string, partyId: string, data: UpdateContractPartyInput) {
    const contract = await contractRepository.findById(contractId);

    if (!contract) {
      throw new Error("Contract not found");
    }

    const existingParty = await contractPartyRepository.findById(partyId);

    if (!existingParty || existingParty.contractId !== contractId) {
      throw new Error("Contract party not found");
    }

    const nextPartnerId = data.partnerId ?? existingParty.partnerId;
    const nextRole = data.role ?? existingParty.role;
    const nextIsPrimary = data.isPrimary ?? existingParty.isPrimary;

    const partner = await partnerRepository.findById(nextPartnerId);

    if (!partner) {
      throw new Error("Partner not found");
    }

    if (!partner.active) {
      throw new Error("Partner is inactive");
    }

    const duplicated = await contractPartyRepository.findByContractAndPartnerAndRole(
      contractId,
      nextPartnerId,
      nextRole,
    );

    if (duplicated && duplicated.id !== existingParty.id) {
      throw new Error("Contract party already exists");
    }

    if (nextIsPrimary === true && !PRIMARY_ALLOWED_ROLES.includes(nextRole)) {
      throw new Error("Role cannot be primary");
    }

    if (nextIsPrimary === true) {
      const existingPrimary = await contractPartyRepository.findPrimaryByContractId(contractId);

      if (existingPrimary && existingPrimary.id !== existingParty.id) {
        throw new Error("Primary contract party already exists");
      }
    }

    return contractPartyRepository.updateById(partyId, {
      ...(data.partnerId !== undefined && { partnerId: data.partnerId }),
      ...(data.role !== undefined && { role: data.role }),
      ...(data.isPrimary !== undefined && { isPrimary: data.isPrimary }),
      ...(data.signOrder !== undefined && { signOrder: data.signOrder }),
    });
  },
};
