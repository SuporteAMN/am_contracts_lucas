import { ProductCategory } from "../../generated/prisma/enums.js";
import { productRepository } from "./productRepository.js";
import { AuditAction, AuditEntityType } from "../../generated/prisma/enums.js";
import { auditLogRepository } from "../AuditLog/auditLogRepository.js";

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

export const productService = {
  async create(data: CreateProductInput, actorUserId: string) {
    const existingProduct = await productRepository.findByName(data.name);

    if (existingProduct) {
      throw new Error("Já existe um serviço com este nome.");
    }

    const product = await productRepository.create(data);

    await auditLogRepository.create({
      entityType: AuditEntityType.PRODUCT,
      entityId: product.id,
      action: AuditAction.CREATE,
      userId: actorUserId,
      description: "Serviço criado",
      changes: product,
    });

    return product;
  },

  async list() {
    return productRepository.findAll();
  },

  async findById(id: string) {
    const product = await productRepository.findById(id);

    if (!product) {
      throw new Error("Serviço não encontrado.");
    }

    return product;
  },

  async update(id: string, data: UpdateProductInput, actorUserId: string) {
    const product = await productRepository.findById(id);

    if (!product) {
      throw new Error("Serviço não encontrado.");
    }

    if (data.name && data.name !== product.name) {
      const existingProduct = await productRepository.findByName(data.name);

      if (existingProduct && existingProduct.id !== id) {
        throw new Error("Já existe um serviço com este nome.");
      }
    }

    const contractLinksCount = await productRepository.countContractLinks(id);

    if (contractLinksCount > 0) {
      if (data.name !== undefined && data.name !== product.name) {
        throw new Error(
          "O nome do serviço não pode ser alterado após vínculo contratual.",
        );
      }

      if (data.category !== undefined && data.category !== product.category) {
        throw new Error(
          "A categoria do serviço não pode ser alterada após vínculo contratual.",
        );
      }
    }

    const updatedProduct = await productRepository.update(id, data);

    await auditLogRepository.create({
      entityType: AuditEntityType.PRODUCT,
      entityId: updatedProduct.id,
      action: AuditAction.UPDATE,
      userId: actorUserId,
      description: "Serviço atualizado",
      changes: {
        previous: product,
        current: updatedProduct,
      },
    });

    return updatedProduct;
  },
};
