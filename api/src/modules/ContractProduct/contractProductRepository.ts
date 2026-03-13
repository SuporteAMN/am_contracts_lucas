import { prisma } from "../../config/prisma.js";

export const contractProductRepository = {
  async findContractById(contractId: string) {
    return prisma.contract.findUnique({
      where: { id: contractId },
    });
  },

  async findProductById(productId: string) {
    return prisma.product.findUnique({
      where: { id: productId },
    });
  },

  async findLink(contractId: string, productId: string) {
    return prisma.contractProduct.findUnique({
      where: {
        contractId_productId: {
          contractId,
          productId,
        },
      },
    });
  },

  async create(contractId: string, productId: string) {
    return prisma.contractProduct.create({
      data: {
        contractId,
        productId,
      },
      include: {
        product: true,
      },
    });
  },

  async findByContractId(contractId: string) {
    return prisma.contractProduct.findMany({
      where: { contractId },
      include: {
        product: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });
  },

  async delete(contractId: string, productId: string) {
    return prisma.contractProduct.delete({
      where: {
        contractId_productId: {
          contractId,
          productId,
        },
      },
    });
  },
};
