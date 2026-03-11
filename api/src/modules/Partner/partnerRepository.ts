import { prisma } from "../../config/prisma.js";
import type {
  CreatePartnerInput,
  ListPartnersQuery,
} from "./partnerSchemas.js";

export const partnerRepository = {
  async create(data: CreatePartnerInput) {
    return prisma.partner.create({
      data: {
        name: data.name,
        type: data.type,
        ...(data.contact !== undefined && { contact: data.contact }),
        ...(data.notes !== undefined && { notes: data.notes }),
        ...(data.active !== undefined && { active: data.active }),
      },
    });
  },

  async findAll(filters?: ListPartnersQuery) {
    return prisma.partner.findMany({
      where: {
        ...(filters?.active !== undefined && { active: filters.active }),
      },
      orderBy: [{ name: "asc" }],
    });
  },

  async findById(id: string) {
    return prisma.partner.findUnique({
      where: { id },
    });
  },
};
