import { ProductCategory } from "../../generated/prisma/enums.js";
import { productRepository } from "./productRepository.js";

type CreateProductInput = {
  name: string;
  category: ProductCategory;
  notes?: string | undefined;
  active?: boolean | undefined;
};

export const productService = {
  async create(data: CreateProductInput) {
    const existingProduct = await productRepository.findByName(data.name);

    if (existingProduct) {
      throw new Error("Product with this name already exists");
    }

    return productRepository.create(data);
  },

  async list() {
    return productRepository.findAll();
  },

  async findById(id: string) {
    const product = await productRepository.findById(id);

    if (!product) {
      throw new Error("Product not found");
    }

    return product;
  },
};
