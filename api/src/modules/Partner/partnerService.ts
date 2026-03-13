import { partnerRepository } from "./partnerRepository.js";
import type {
  CreatePartnerInput,
  UpdatePartnerInput,
  ListPartnersQuery,
} from "./partnerSchemas.js";

export const partnerService = {
  async create(data: CreatePartnerInput) {
    return partnerRepository.create(data);
  },

  async list(filters?: ListPartnersQuery) {
    return partnerRepository.findAll(filters);
  },

  async findById(id: string) {
    const partner = await partnerRepository.findById(id);

    if (!partner) {
      throw new Error("Partner not found");
    }

    return partner;
  },

  async update(id: string, data: UpdatePartnerInput) {
    const partner = await partnerRepository.findById(id);

    if (!partner) {
      throw new Error("Partner not found");
    }

    return partnerRepository.update(id, data);
  },
};
