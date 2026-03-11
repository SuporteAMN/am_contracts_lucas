import { partnerRepository } from "./partnerRepository.js";
import type {
  CreatePartnerInput,
  UpdatePartnerInput,
  ListPartnersQuery,
} from "./partnerSchemas.js";

export const partnerService = {
  async createPartner(data: CreatePartnerInput) {
    return partnerRepository.create(data);
  },

  async listPartners(filters?: ListPartnersQuery) {
    return partnerRepository.findAll(filters);
  },

  async getPartnerById(id: string) {
    const partner = await partnerRepository.findById(id);

    if (!partner) {
      throw new Error("Partner not found");
    }

    return partner;
  },

  async updatePartner(id: string, data: UpdatePartnerInput) {
    const partner = await partnerRepository.findById(id);

    if (!partner) {
      throw new Error("Partner not found");
    }

    return partnerRepository.update(id, data);
  },
};
