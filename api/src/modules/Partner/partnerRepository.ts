import { prisma } from "../../config/prisma.js";
import type {
  CreatePartnerInput,
  UpdatePartnerInput,
  ListPartnersQuery,
} from "./partnerSchemas.js";

export const partnerRepository = {
  mapPartnerWithCounts(partner: {
    id: string;
    name: string;
    cnpj: string | null;
    type: string;
    contact: string | null;
    notes: string | null;
    active: boolean;
    createdAt: Date;
    updatedAt: Date;
    _count: {
      contractParties: number;
    };
  }) {
    return {
      id: partner.id,
      name: partner.name,
      cnpj: partner.cnpj,
      type: partner.type,
      contact: partner.contact,
      notes: partner.notes,
      active: partner.active,
      createdAt: partner.createdAt,
      updatedAt: partner.updatedAt,
      contractLinksCount: partner._count.contractParties,
    };
  },

  async create(data: CreatePartnerInput) {
    const partner = await prisma.partner.create({
      data: {
        name: data.name,
        ...(data.cnpj !== undefined && { cnpj: data.cnpj }),
        type: data.type,
        ...(data.contact !== undefined && { contact: data.contact }),
        ...(data.notes !== undefined && { notes: data.notes }),
        ...(data.active !== undefined && { active: data.active }),
      },
      include: {
        _count: {
          select: {
            contractParties: true,
          },
        },
      },
    });

    return this.mapPartnerWithCounts(partner);
  },

  async findAll(filters?: ListPartnersQuery) {
    const partners = await prisma.partner.findMany({
      where: {
        ...(filters?.active !== undefined && { active: filters.active }),
      },
      orderBy: [{ name: "asc" }],
      include: {
        _count: {
          select: {
            contractParties: true,
          },
        },
      },
    });

    return partners.map((partner) => this.mapPartnerWithCounts(partner));
  },

  async findById(id: string) {
    const partner = await prisma.partner.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            contractParties: true,
          },
        },
      },
    });

    return partner ? this.mapPartnerWithCounts(partner) : null;
  },

  async update(id: string, data: UpdatePartnerInput) {
    const partner = await prisma.partner.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.cnpj !== undefined && { cnpj: data.cnpj }),
        ...(data.type !== undefined && { type: data.type }),
        ...(data.contact !== undefined && { contact: data.contact }),
        ...(data.notes !== undefined && { notes: data.notes }),
        ...(data.active !== undefined && { active: data.active }),
      },
      include: {
        _count: {
          select: {
            contractParties: true,
          },
        },
      },
    });

    return this.mapPartnerWithCounts(partner);
  },

  async countContractLinks(id: string) {
    return prisma.contractParty.count({
      where: {
        partnerId: id,
      },
    });
  },

  async findByCnpj(cnpj: string) {
    const partner = await prisma.partner.findUnique({
      where: { cnpj },
      include: {
        _count: {
          select: {
            contractParties: true,
          },
        },
      },
    });

    return partner ? this.mapPartnerWithCounts(partner) : null;
  },
};
