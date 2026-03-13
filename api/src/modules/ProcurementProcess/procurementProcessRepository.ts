import { prisma } from "../../config/prisma.js";
import type {
  CreateProcurementProcessInput,
  UpdateProcurementProcessInput,
} from "./procurementProcessSchemas.js";

export const procurementProcessRepository = {
  async create(data: CreateProcurementProcessInput) {
    return prisma.procurementProcess.create({
      data: {
        number: data.number,
        title: data.title,
        modality: data.modality,
        status: data.status,
        ...(data.description !== undefined && { description: data.description }),
        ...(data.publishedAt !== undefined && {
          publishedAt: new Date(data.publishedAt),
        }),
        ...(data.openedAt !== undefined && {
          openedAt: new Date(data.openedAt),
        }),
        ...(data.homologatedAt !== undefined && {
          homologatedAt: new Date(data.homologatedAt),
        }),
        ...(data.notes !== undefined && { notes: data.notes }),
      },
    });
  },

  async findAll() {
    return prisma.procurementProcess.findMany({
      orderBy: {
        createdAt: "desc",
      },
    });
  },

  async findById(id: string) {
    return prisma.procurementProcess.findUnique({
      where: { id },
    });
  },

  async findByNumber(number: string) {
    return prisma.procurementProcess.findUnique({
      where: { number },
    });
  },

  async update(id: string, data: UpdateProcurementProcessInput) {
    return prisma.procurementProcess.update({
      where: { id },
      data: {
        ...(data.number !== undefined && { number: data.number }),
        ...(data.title !== undefined && { title: data.title }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.modality !== undefined && { modality: data.modality }),
        ...(data.status !== undefined && { status: data.status }),
        ...(data.publishedAt !== undefined && {
          publishedAt: new Date(data.publishedAt),
        }),
        ...(data.openedAt !== undefined && {
          openedAt: new Date(data.openedAt),
        }),
        ...(data.homologatedAt !== undefined && {
          homologatedAt: new Date(data.homologatedAt),
        }),
        ...(data.notes !== undefined && { notes: data.notes }),
      },
    });
  },
};
