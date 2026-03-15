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
  mapProductWithCounts(product: {
    id: string;
    name: string;
    category: ProductCategory;
    notes: string | null;
    active: boolean;
    createdAt: Date;
    updatedAt: Date;
    _count: {
      contractProducts: number;
    };
  }) {
    return {
      id: product.id,
      name: product.name,
      category: product.category,
      notes: product.notes,
      active: product.active,
      createdAt: product.createdAt,
      updatedAt: product.updatedAt,
      contractLinksCount: product._count.contractProducts,
    };
  },

  async create(data: CreateProductInput) {
    const product = await prisma.product.create({
      data: {
        name: data.name,
        category: data.category,
        active: data.active ?? true,
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
      },
      include: {
        _count: {
          select: {
            contractProducts: true,
          },
        },
      },
    });

    return this.mapProductWithCounts(product);
  },

  async findAll() {
    const products = await prisma.product.findMany({
      orderBy: {
        createdAt: "desc",
      },
      include: {
        _count: {
          select: {
            contractProducts: true,
          },
        },
      },
    });

    return products.map((product) => this.mapProductWithCounts(product));
  },

  async findById(id: string) {
    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            contractProducts: true,
          },
        },
      },
    });

    return product ? this.mapProductWithCounts(product) : null;
  },

  async findByName(name: string) {
    return prisma.product.findUnique({
      where: { name },
    });
  },

  async update(id: string, data: UpdateProductInput) {
    const product = await prisma.product.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.category !== undefined ? { category: data.category } : {}),
        ...(data.active !== undefined ? { active: data.active } : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
      },
      include: {
        _count: {
          select: {
            contractProducts: true,
          },
        },
      },
    });

    return this.mapProductWithCounts(product);
  },

  async countContractLinks(id: string) {
    return prisma.contractProduct.count({
      where: {
        productId: id,
      },
    });
  },
};
