import { procurementProcessRepository } from "./procurementProcessRepository.js";
import type {
  CreateProcurementProcessInput,
  UpdateProcurementProcessInput,
} from "./procurementProcessSchemas.js";

function validateProcessDates(data: {
  publishedAt?: Date | null | undefined;
  openedAt?: Date | null | undefined;
  homologatedAt?: Date | null | undefined;
}) {
  if (data.publishedAt && data.openedAt && data.openedAt < data.publishedAt) {
    throw new Error("openedAt cannot be earlier than publishedAt");
  }

  if (data.openedAt && data.homologatedAt && data.homologatedAt < data.openedAt) {
    throw new Error("homologatedAt cannot be earlier than openedAt");
  }
}

export const procurementProcessService = {
  async create(data: CreateProcurementProcessInput) {
    const existingProcess = await procurementProcessRepository.findByNumber(
      data.number,
    );

    if (existingProcess) {
      throw new Error("Procurement process number already exists");
    }

    validateProcessDates({
      publishedAt:
        data.publishedAt !== undefined ? new Date(data.publishedAt) : undefined,
      openedAt: data.openedAt !== undefined ? new Date(data.openedAt) : undefined,
      homologatedAt:
        data.homologatedAt !== undefined
          ? new Date(data.homologatedAt)
          : undefined,
    });

    return procurementProcessRepository.create(data);
  },

  async list() {
    return procurementProcessRepository.findAll();
  },

  async findById(id: string) {
    const process = await procurementProcessRepository.findById(id);

    if (!process) {
      throw new Error("Procurement process not found");
    }

    return process;
  },

  async update(id: string, data: UpdateProcurementProcessInput) {
    const existingProcess = await procurementProcessRepository.findById(id);

    if (!existingProcess) {
      throw new Error("Procurement process not found");
    }

    if (data.number !== undefined && data.number !== existingProcess.number) {
      const processWithSameNumber =
        await procurementProcessRepository.findByNumber(data.number);

      if (processWithSameNumber && processWithSameNumber.id !== id) {
        throw new Error("Procurement process number already exists");
      }
    }

    validateProcessDates({
      publishedAt:
        data.publishedAt !== undefined
          ? new Date(data.publishedAt)
          : existingProcess.publishedAt,
      openedAt:
        data.openedAt !== undefined
          ? new Date(data.openedAt)
          : existingProcess.openedAt,
      homologatedAt:
        data.homologatedAt !== undefined
          ? new Date(data.homologatedAt)
          : existingProcess.homologatedAt,
    });

    return procurementProcessRepository.update(id, data);
  },
};
