import { prisma } from "../../config/prisma.js";
import { ProductCategory } from "../../generated/prisma/enums.js";

type CreateProductInput = {
  name: string;
  category: ProductCategory;
  notes?: string | undefined;
  active?: boolean | undefined;
};

type UpdateProductInput = {
  name?: string | undefined;
  category?: ProductCategory | undefined;
  notes?: string | undefined;
  active?: boolean | undefined;
};

export const productRepository = {
  async create(data: CreateProductInput) {
    return prisma.product.create({
      data: {
        name: data.name,
        category: data.category,
        active: data.active ?? true,
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
      },
    });
  },

  async findAll() {
    return prisma.product.findMany({
      orderBy: {
        createdAt: "desc",
      },
    });
  },

  async findById(id: string) {
    return prisma.product.findUnique({
      where: { id },
    });
  },

  async findByName(name: string) {
    return prisma.product.findUnique({
      where: { name },
    });
  },

  async update(id: string, data: UpdateProductInput) {
    return prisma.product.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.category !== undefined ? { category: data.category } : {}),
        ...(data.active !== undefined ? { active: data.active } : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
      },
    });
  },
};
