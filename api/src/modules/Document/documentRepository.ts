import { prisma } from "../../config/prisma.js";
import { DocumentStatus, DocumentType, StorageProvider } from "../../generated/prisma/enums.js";

const documentInclude = {
  amendment: true,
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

export type CreateDocumentData = {
  id: string;
  contractId: string;
  amendmentId?: string;
  fileName: string;
  originalFileName: string;
  mimeType: string;
  fileSize: number;
  storageProvider: StorageProvider;
  bucketName: string;
  storageKey: string;
  checksum?: string;
  type: DocumentType;
  uploadedByUserId: string;
  notes?: string;
};

export type ReplaceDocumentData = {
  nextDocumentId: string;
  currentDocumentId: string;
  uploadedByUserId: string;
  fileName: string;
  originalFileName: string;
  mimeType: string;
  fileSize: number;
  storageProvider: StorageProvider;
  bucketName: string;
  storageKey: string;
  checksum?: string;
  notes?: string;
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

  async findAllByAmendmentId(contractId: string, amendmentId: string) {
    return prisma.document.findMany({
      where: {
        contractId,
        amendmentId,
        status: {
          not: DocumentStatus.DELETED,
        },
      },
      include: documentInclude,
      orderBy: [{ uploadedAt: "desc" }, { createdAt: "desc" }],
    });
  },

  async findActiveAmendmentMainDocument(amendmentId: string) {
    return prisma.document.findFirst({
      where: {
        amendmentId,
        type: DocumentType.AMENDMENT,
        status: DocumentStatus.ACTIVE,
      },
    });
  },

  async create(data: CreateDocumentData) {
    const createData = {
      id: data.id,
      contractId: data.contractId,
      fileName: data.fileName,
      originalFileName: data.originalFileName,
      mimeType: data.mimeType,
      fileSize: data.fileSize,
      storageProvider: data.storageProvider,
      bucketName: data.bucketName,
      storageKey: data.storageKey,
      type: data.type,
      uploadedByUserId: data.uploadedByUserId,
      ...(data.amendmentId ? { amendmentId: data.amendmentId } : {}),
      ...(data.checksum ? { checksum: data.checksum } : {}),
      ...(data.notes ? { notes: data.notes } : {}),
    };

    return prisma.document.create({
      data: createData,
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

  async replace(data: ReplaceDocumentData) {
    return prisma.$transaction(async (tx) => {
      const currentDocument = await tx.document.findUniqueOrThrow({
        where: { id: data.currentDocumentId },
      });

      await tx.document.update({
        where: { id: data.currentDocumentId },
        data: {
          status: DocumentStatus.REPLACED,
        },
      });

      const nextDocument = await tx.document.create({
        data: {
          id: data.nextDocumentId,
          contractId: currentDocument.contractId,
          amendmentId: currentDocument.amendmentId,
          fileName: data.fileName,
          originalFileName: data.originalFileName,
          mimeType: data.mimeType,
          fileSize: data.fileSize,
          storageProvider: data.storageProvider,
          bucketName: data.bucketName,
          storageKey: data.storageKey,
          type: currentDocument.type,
          uploadedByUserId: data.uploadedByUserId,
          ...(data.checksum ? { checksum: data.checksum } : {}),
          ...((data.notes ?? currentDocument.notes) ? { notes: data.notes ?? currentDocument.notes } : {}),
        },
        include: documentInclude,
      });

      await tx.document.update({
        where: { id: data.currentDocumentId },
        data: {
          replacedByDocumentId: nextDocument.id,
        },
      });

      return nextDocument;
    });
  },
};
