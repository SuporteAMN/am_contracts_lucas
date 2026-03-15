import { prisma } from "../../config/prisma.js";
import { DocumentStatus, DocumentType } from "../../generated/prisma/enums.js";
import type {
  CreateDocumentInput,
  ReplaceDocumentInput,
} from "./documentSchemas.js";

const documentInclude = {
  contractAmendment: true,
  uploadedBy: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      active: true,
    },
  },
  replacedBy: true,
};

type CreateDocumentData = CreateDocumentInput & {
  contractId: string;
  contractAmendmentId?: string;
  uploadedByUserId: string;
};

export const documentRepository = {
  async findById(id: string) {
    return prisma.document.findUnique({
      where: { id },
      include: documentInclude,
    });
  },

  async findAllByContractId(contractId: string) {
    return prisma.document.findMany({
      where: {
        contractId,
        status: {
          not: DocumentStatus.DELETED,
        },
      },
      include: documentInclude,
      orderBy: [{ uploadedAt: "desc" }, { createdAt: "desc" }],
    });
  },

  async findAllByAmendmentId(contractId: string, contractAmendmentId: string) {
    return prisma.document.findMany({
      where: {
        contractId,
        contractAmendmentId,
        status: {
          not: DocumentStatus.DELETED,
        },
      },
      include: documentInclude,
      orderBy: [{ uploadedAt: "desc" }, { createdAt: "desc" }],
    });
  },

  async findActiveAmendmentMainDocument(contractAmendmentId: string) {
    return prisma.document.findFirst({
      where: {
        contractAmendmentId,
        type: DocumentType.CONTRACT_AMENDMENT,
        status: DocumentStatus.ACTIVE,
      },
    });
  },

  async create(data: CreateDocumentData) {
    return prisma.document.create({
      data: {
        contractId: data.contractId,
        fileUrl: data.fileUrl,
        fileName: data.fileName,
        mimeType: data.mimeType,
        type: data.type,
        uploadedByUserId: data.uploadedByUserId,
        ...(data.contractAmendmentId !== undefined && {
          contractAmendmentId: data.contractAmendmentId,
        }),
        ...(data.description !== undefined && { description: data.description }),
      },
      include: documentInclude,
    });
  },

  async archive(id: string) {
    return prisma.document.update({
      where: { id },
      data: {
        status: DocumentStatus.ARCHIVED,
      },
      include: documentInclude,
    });
  },

  async softDelete(id: string) {
    return prisma.document.update({
      where: { id },
      data: {
        status: DocumentStatus.DELETED,
      },
      include: documentInclude,
    });
  },

  async replace(
    currentDocumentId: string,
    uploadedByUserId: string,
    data: ReplaceDocumentInput,
  ) {
    return prisma.$transaction(async (tx) => {
      const currentDocument = await tx.document.findUniqueOrThrow({
        where: { id: currentDocumentId },
      });

      await tx.document.update({
        where: { id: currentDocumentId },
        data: {
          status: DocumentStatus.REPLACED,
        },
      });

      const nextDocument = await tx.document.create({
        data: {
          contractId: currentDocument.contractId,
          ...(currentDocument.contractAmendmentId !== null && {
            contractAmendmentId: currentDocument.contractAmendmentId,
          }),
          fileUrl: data.fileUrl,
          fileName: data.fileName,
          mimeType: data.mimeType,
          type: currentDocument.type,
          uploadedByUserId,
          description: data.description ?? currentDocument.description,
        },
        include: documentInclude,
      });

      await tx.document.update({
        where: { id: currentDocumentId },
        data: {
          replacedByDocumentId: nextDocument.id,
        },
      });

      return nextDocument;
    });
  },
};
