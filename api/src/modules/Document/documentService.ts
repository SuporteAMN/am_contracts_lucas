import crypto from "node:crypto";
import {
  AuditAction,
  AuditEntityType,
  ContractEventType,
  DocumentStatus,
  DocumentType,
  ReferenceType,
  StorageProvider,
} from "../../generated/prisma/enums.js";
import { documentStorageConfig } from "../../config/documentStorage.js";
import { auditLogRepository } from "../AuditLog/auditLogRepository.js";
import { contractEventRepository } from "../ContractEvent/contractEventRepository.js";
import { contractRepository } from "../Contract/contractRepository.js";
import { contractAmendmentRepository } from "../ContractAmendment/contractAmendmentRepository.js";
import { getStorageProvider } from "../../storage/documentStorage.js";
import type { CreateDocumentInput, ReplaceDocumentInput } from "./documentSchemas.js";
import {
  buildDocumentChecksum,
  isPdfBuffer,
  normalizeUploadedOriginalName,
  sanitizeDocumentFileName,
} from "./documentUpload.js";
import { documentRepository } from "./documentRepository.js";

type UploadedDocumentFile = {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
  size: number;
};

function mapActiveAmendmentDocumentConstraint(error: unknown): never {
  if (
    error instanceof Error &&
    error.message.includes("documents_single_active_amendment_main_idx")
  ) {
    throw new Error("Contract amendment already has an active main document");
  }

  throw error;
}

function validateDocumentContext(type: DocumentType, amendmentId?: string) {
  const requiresAmendment = type === DocumentType.AMENDMENT;
  const forbidsAmendment = type === DocumentType.ORIGINAL_CONTRACT;

  if (requiresAmendment && !amendmentId) {
    throw new Error("Document type requires an amendmentId");
  }

  if (forbidsAmendment && amendmentId) {
    throw new Error("Document type cannot have an amendmentId");
  }
}

function ensureUploadFile(file: UploadedDocumentFile | undefined) {
  if (!file) {
    throw new Error("Document file is required");
  }

  if (!documentStorageConfig.allowedMimeTypes.includes(file.mimetype)) {
    throw new Error("Unsupported document mime type");
  }

  if (file.size > documentStorageConfig.maxUploadSize) {
    throw new Error("Document exceeds maximum allowed size");
  }

  if (file.mimetype === "application/pdf" && !isPdfBuffer(file.buffer)) {
    throw new Error("Invalid PDF file");
  }

  return file;
}

async function validateContractAndAmendment(contractId: string, amendmentId?: string) {
  const contract = await contractRepository.findById(contractId);

  if (!contract) {
    throw new Error("Contract not found");
  }

  if (!amendmentId) {
    return { contract, amendment: null };
  }

  const amendment = await contractAmendmentRepository.findById(amendmentId);

  if (!amendment || amendment.contractId !== contractId) {
    throw new Error("Contract amendment not found");
  }

  return { contract, amendment };
}

async function ensureSingleActiveAmendmentDocument(amendmentId: string, documentType: DocumentType) {
  if (documentType !== DocumentType.AMENDMENT) {
    return;
  }

  const existingDocument = await documentRepository.findActiveAmendmentMainDocument(amendmentId);

  if (existingDocument) {
    throw new Error("Contract amendment already has an active main document");
  }
}

function ensureDocumentIsAccessible(document: Awaited<ReturnType<typeof documentRepository.findById>>) {
  if (!document || document.status === DocumentStatus.DELETED) {
    throw new Error("Document not found");
  }

  return document;
}

function buildStorageKey(contractId: string, fileName: string, documentId: string, amendmentId?: string) {
  if (amendmentId) {
    return `contracts/${contractId}/amendments/${amendmentId}/documents/${documentId}/${fileName}`;
  }

  return `contracts/${contractId}/documents/${documentId}/${fileName}`;
}

function buildDownloadPath(contractId: string, documentId: string, amendmentId?: string) {
  if (amendmentId) {
    return `/contracts/${contractId}/amendments/${amendmentId}/documents/${documentId}/file`;
  }

  return `/contracts/${contractId}/documents/${documentId}/file`;
}

function buildContractEventDescription(
  contractNumberOrId: string,
  amendmentNumber?: number,
) {
  if (amendmentNumber !== undefined) {
    return `Documento formal anexado ao aditivo A-${String(amendmentNumber).padStart(3, "0")} do contrato ${contractNumberOrId}.`;
  }

  return `Documento anexado ao contrato ${contractNumberOrId}.`;
}

function presentDocument<T extends {
  id: string;
  contractId: string | null;
  amendmentId: string | null;
  originalFileName: string;
  notes: string | null;
}>(document: T) {
  const contractId = document.contractId ?? "";
  const downloadPath = buildDownloadPath(contractId, document.id, document.amendmentId ?? undefined);
  const normalizedOriginalFileName = normalizeUploadedOriginalName(document.originalFileName);

  return {
    ...document,
    originalFileName: normalizedOriginalFileName,
    fileName: normalizedOriginalFileName,
    description: document.notes,
    downloadPath,
    fileUrl: downloadPath,
  };
}

async function uploadDocumentObject(
  contractId: string,
  file: UploadedDocumentFile,
  amendmentId?: string,
) {
  const storageProvider = getStorageProvider();
  const documentId = crypto.randomUUID();
  const normalizedOriginalName = normalizeUploadedOriginalName(file.originalname);
  const safeFileName = sanitizeDocumentFileName(normalizedOriginalName);
  const storageKey = buildStorageKey(contractId, safeFileName, documentId, amendmentId);
  const checksum = buildDocumentChecksum(file.buffer);

  const storageResult = await storageProvider.upload({
    bucketName: documentStorageConfig.minio.bucket,
    key: storageKey,
    body: file.buffer,
    contentType: file.mimetype,
    checksum,
  });

  return {
    id: documentId,
    fileName: safeFileName,
    originalFileName: normalizedOriginalName,
    mimeType: file.mimetype,
    fileSize: file.size,
    storageProvider: storageProvider.providerName as StorageProvider,
    bucketName: storageResult.bucketName,
    storageKey: storageResult.key,
    checksum: storageResult.checksum ?? checksum,
  };
}

export const documentService = {
  async create(
    contractId: string,
    data: CreateDocumentInput,
    file: UploadedDocumentFile | undefined,
    uploadedByUserId: string,
    amendmentId?: string,
  ) {
    validateDocumentContext(data.type, amendmentId);
    const uploadFile = ensureUploadFile(file);
    const { contract, amendment } = await validateContractAndAmendment(contractId, amendmentId);

    if (amendmentId) {
      await ensureSingleActiveAmendmentDocument(amendmentId, data.type);
    }

    const uploadedObject = await uploadDocumentObject(contractId, uploadFile, amendmentId);

    try {
      const document = await documentRepository
        .create({
          ...uploadedObject,
          contractId,
          ...(amendmentId ? { amendmentId } : {}),
          uploadedByUserId,
          type: data.type,
          ...(data.notes ? { notes: data.notes } : {}),
        })
        .catch(mapActiveAmendmentDocumentConstraint);

      await Promise.all([
        auditLogRepository.create({
          entityType: AuditEntityType.DOCUMENT,
          entityId: document.id,
          action: AuditAction.UPLOAD,
          userId: uploadedByUserId,
          description: "Document uploaded to object storage",
          changes: {
            type: document.type,
            contractNumber: contract.contractNumber,
            originalFileName: document.originalFileName,
            fileName: document.fileName,
            contractId: document.contractId,
            amendmentId: document.amendmentId,
            bucketName: document.bucketName,
            storageKey: document.storageKey,
            status: document.status,
          },
        }),
        contractEventRepository.create({
          contractId,
          type: ContractEventType.DOCUMENT_ATTACHED,
          referenceType: ReferenceType.DOCUMENT,
          referenceId: document.id,
          description: buildContractEventDescription(
            contract.contractNumber ?? contract.id,
            amendment?.amendmentNumber,
          ),
        }),
      ]);

      return presentDocument(document);
    } catch (error) {
      await getStorageProvider().delete(uploadedObject.bucketName, uploadedObject.storageKey).catch(() => undefined);
      throw error;
    }
  },

  async listByContractId(contractId: string) {
    await validateContractAndAmendment(contractId);
    const documents = await documentRepository.findAllByContractId(contractId);
    return documents.map(presentDocument);
  },

  async listByAmendmentId(contractId: string, amendmentId: string) {
    await validateContractAndAmendment(contractId, amendmentId);
    const documents = await documentRepository.findAllByAmendmentId(contractId, amendmentId);
    return documents.map(presentDocument);
  },

  async findById(contractId: string, documentId: string, amendmentId?: string) {
    await validateContractAndAmendment(contractId, amendmentId);
    const document = ensureDocumentIsAccessible(await documentRepository.findById(documentId));

    if (document.contractId !== contractId) {
      throw new Error("Document not found");
    }

    if (amendmentId !== undefined && document.amendmentId !== amendmentId) {
      throw new Error("Document not found");
    }

    return presentDocument(document);
  },

  async getDownloadPayload(contractId: string, documentId: string, amendmentId?: string) {
    await validateContractAndAmendment(contractId, amendmentId);
    const document = ensureDocumentIsAccessible(await documentRepository.findById(documentId));

    if (document.contractId !== contractId) {
      throw new Error("Document not found");
    }

    if (amendmentId !== undefined && document.amendmentId !== amendmentId) {
      throw new Error("Document not found");
    }

    if (document.storageProvider === StorageProvider.OTHER) {
      return {
        document,
        redirectTo: document.storageKey,
      };
    }

    const streamResult = await getStorageProvider().getObjectStream(
      document.bucketName,
      document.storageKey,
    );

    return {
      document,
      redirectTo: null,
      stream: streamResult.stream,
      contentType: streamResult.contentType ?? document.mimeType,
      contentLength: streamResult.contentLength ?? document.fileSize,
    };
  },

  async archive(contractId: string, documentId: string, actorUserId: string, amendmentId?: string) {
    await this.findById(contractId, documentId, amendmentId);
    const document = ensureDocumentIsAccessible(await documentRepository.findById(documentId));
    const contract = await contractRepository.findById(contractId);

    if (document.status === DocumentStatus.ARCHIVED) {
      throw new Error("Document is already archived");
    }

    if (document.status === DocumentStatus.REPLACED) {
      throw new Error("Replaced documents cannot be archived");
    }

    const archivedDocument = await documentRepository.archive(documentId);

    await auditLogRepository.create({
      entityType: AuditEntityType.DOCUMENT,
      entityId: archivedDocument.id,
      action: AuditAction.STATUS_CHANGE,
      userId: actorUserId,
      description: "Document archived",
      changes: {
        type: archivedDocument.type,
        contractNumber: contract?.contractNumber ?? null,
        originalFileName: archivedDocument.originalFileName,
        fileName: archivedDocument.fileName,
        status: archivedDocument.status,
      },
    });

    return presentDocument(archivedDocument);
  },

  async softDelete(contractId: string, documentId: string, actorUserId: string, amendmentId?: string) {
    await this.findById(contractId, documentId, amendmentId);
    const document = ensureDocumentIsAccessible(await documentRepository.findById(documentId));
    const contract = await contractRepository.findById(contractId);

    if (document.status === DocumentStatus.DELETED) {
      throw new Error("Document not found");
    }

    const deletedDocument = await documentRepository.softDelete(documentId);

    await auditLogRepository.create({
      entityType: AuditEntityType.DOCUMENT,
      entityId: deletedDocument.id,
      action: AuditAction.DELETE,
      userId: actorUserId,
      description: "Document deleted logically",
      changes: {
        type: deletedDocument.type,
        contractNumber: contract?.contractNumber ?? null,
        originalFileName: deletedDocument.originalFileName,
        fileName: deletedDocument.fileName,
        status: deletedDocument.status,
      },
    });

    return presentDocument(deletedDocument);
  },

  async replace(
    contractId: string,
    documentId: string,
    data: ReplaceDocumentInput,
    file: UploadedDocumentFile | undefined,
    actorUserId: string,
    amendmentId?: string,
  ) {
    const currentDocumentView = await this.findById(contractId, documentId, amendmentId);
    const currentDocument = ensureDocumentIsAccessible(await documentRepository.findById(currentDocumentView.id));
    const contract = await contractRepository.findById(contractId);
    const uploadFile = ensureUploadFile(file);

    if (currentDocument.type === DocumentType.AMENDMENT && !currentDocument.amendmentId) {
      throw new Error("Document type requires an amendmentId");
    }

    if (currentDocument.type === DocumentType.AMENDMENT && currentDocument.amendmentId) {
      const activeMainDocument = await documentRepository.findActiveAmendmentMainDocument(
        currentDocument.amendmentId,
      );

      if (activeMainDocument && activeMainDocument.id !== currentDocument.id) {
        throw new Error("Contract amendment already has an active main document");
      }
    }

    if (
      currentDocument.status === DocumentStatus.REPLACED ||
      currentDocument.status === DocumentStatus.DELETED
    ) {
      throw new Error("Document cannot be replaced");
    }

    const uploadedObject = await uploadDocumentObject(
      contractId,
      uploadFile,
      currentDocument.amendmentId ?? undefined,
    );

    try {
      const nextDocument = await documentRepository
        .replace({
          nextDocumentId: uploadedObject.id,
          currentDocumentId: currentDocument.id,
          uploadedByUserId: actorUserId,
          ...uploadedObject,
          ...(data.notes ? { notes: data.notes } : {}),
        })
        .catch(mapActiveAmendmentDocumentConstraint);

      await auditLogRepository.create({
        entityType: AuditEntityType.DOCUMENT,
        entityId: currentDocument.id,
        action: AuditAction.UPDATE,
        userId: actorUserId,
        description: "Document replaced",
        changes: {
          type: currentDocument.type,
          contractNumber: contract?.contractNumber ?? null,
          originalFileName: currentDocument.originalFileName,
          fileName: currentDocument.fileName,
          replacementOriginalFileName: nextDocument.originalFileName,
          replacedByDocumentId: nextDocument.id,
        },
      });

      return presentDocument(nextDocument);
    } catch (error) {
      await getStorageProvider().delete(uploadedObject.bucketName, uploadedObject.storageKey).catch(() => undefined);
      throw error;
    }
  },
};
