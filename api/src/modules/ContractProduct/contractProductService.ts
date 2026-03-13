import { contractProductRepository } from "./contractProductRepository.js";

export const contractProductService = {
  async create(contractId: string, productId: string) {
    const contract =
      await contractProductRepository.findContractById(contractId);

    if (!contract) {
      throw new Error("Contract not found");
    }

    const product = await contractProductRepository.findProductById(productId);

    if (!product) {
      throw new Error("Product not found");
    }

    if (!product.active) {
      throw new Error("Product is inactive");
    }

    const existingLink = await contractProductRepository.findLink(
      contractId,
      productId,
    );

    if (existingLink) {
      throw new Error("Product already linked to this contract");
    }

    return contractProductRepository.create(contractId, productId);
  },

  async listByContractId(contractId: string) {
    const contract =
      await contractProductRepository.findContractById(contractId);

    if (!contract) {
      throw new Error("Contract not found");
    }

    return contractProductRepository.findByContractId(contractId);
  },

  async delete(contractId: string, productId: string) {
    const contract =
      await contractProductRepository.findContractById(contractId);

    if (!contract) {
      throw new Error("Contract not found");
    }

    const existingLink = await contractProductRepository.findLink(
      contractId,
      productId,
    );

    if (!existingLink) {
      throw new Error("Contract product link not found");
    }

    await contractProductRepository.delete(contractId, productId);
  },
};
