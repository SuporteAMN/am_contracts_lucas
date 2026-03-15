import {
  AuditAction,
  AuditEntityType,
  DocumentStatus,
  DocumentType,
} from "../../generated/prisma/enums.js";
import { auditLogRepository } from "../AuditLog/auditLogRepository.js";
import { contractRepository } from "../Contract/contractRepository.js";
import { contractAmendmentRepository } from "../ContractAmendment/contractAmendmentRepository.js";
import { documentRepository } from "./documentRepository.js";
import type {
  CreateDocumentInput,
  ReplaceDocumentInput,
} from "./documentSchemas.js";

function mapActiveAmendmentDocumentConstraint(error: unknown): never {
  if (
    error instanceof Error &&
    error.message.includes("documents_single_active_amendment_main_idx")
  ) {
    throw new Error("Contract amendment already has an active main document");
  }

  throw error;
}

function validateDocumentContext(
  type: DocumentType,
  contractAmendmentId?: string | undefined,
) {
  const requiresAmendment =
    type === DocumentType.CONTRACT_AMENDMENT ||
    type === DocumentType.AMENDMENT_ATTACHMENT;

  const forbidsAmendment =
    type === DocumentType.CONTRACT || type === DocumentType.CONTRACT_ATTACHMENT;

  if (requiresAmendment && !contractAmendmentId) {
    throw new Error("Document type requires a contractAmendmentId");
  }

  if (forbidsAmendment && contractAmendmentId) {
    throw new Error("Document type cannot have a contractAmendmentId");
  }
}

async function validateContractAndAmendment(
  contractId: string,
  contractAmendmentId?: string | undefined,
) {
  const contract = await contractRepository.findById(contractId);

  if (!contract) {
    throw new Error("Contract not found");
  }

  if (!contractAmendmentId) {
    return { contract, amendment: null };
  }

  const amendment = await contractAmendmentRepository.findById(contractAmendmentId);

  if (!amendment || amendment.contractId !== contractId) {
    throw new Error("Contract amendment not found");
  }

  return { contract, amendment };
}

async function ensureSingleActiveAmendmentDocument(
  contractAmendmentId: string,
  documentType: DocumentType,
) {
  if (documentType !== DocumentType.CONTRACT_AMENDMENT) {
    return;
  }

  const existingDocument =
    await documentRepository.findActiveAmendmentMainDocument(contractAmendmentId);

  if (existingDocument) {
    throw new Error("Contract amendment already has an active main document");
  }
}

function ensureDocumentIsAccessible(
  document: Awaited<ReturnType<typeof documentRepository.findById>>,
) {
  if (!document || document.status === DocumentStatus.DELETED) {
    throw new Error("Document not found");
  }

  return document;
}

export const documentService = {
  async create(
    contractId: string,
    data: CreateDocumentInput,
    uploadedByUserId: string,
    contractAmendmentId?: string,
  ) {
    // PDF validation is metadata-first until the API takes control of file upload.
    validateDocumentContext(data.type, contractAmendmentId);
    await validateContractAndAmendment(contractId, contractAmendmentId);

    if (contractAmendmentId) {
      await ensureSingleActiveAmendmentDocument(contractAmendmentId, data.type);
    }

    const document = await documentRepository
      .create({
        contractId,
        uploadedByUserId,
        ...(contractAmendmentId !== undefined && { contractAmendmentId }),
        ...data,
      })
      .catch(mapActiveAmendmentDocumentConstraint);

    await auditLogRepository.create({
      entityType: AuditEntityType.DOCUMENT,
      entityId: document.id,
      action: AuditAction.CREATE,
      userId: uploadedByUserId,
      description: "Document created",
      changes: {
        contractId: document.contractId,
        contractAmendmentId: document.contractAmendmentId,
        type: document.type,
        status: document.status,
      },
    });

    return document;
  },

  async listByContractId(contractId: string) {
    await validateContractAndAmendment(contractId);
    return documentRepository.findAllByContractId(contractId);
  },

  async listByAmendmentId(contractId: string, contractAmendmentId: string) {
    await validateContractAndAmendment(contractId, contractAmendmentId);
    return documentRepository.findAllByAmendmentId(contractId, contractAmendmentId);
  },

  async findById(
    contractId: string,
    documentId: string,
    contractAmendmentId?: string,
  ) {
    await validateContractAndAmendment(contractId, contractAmendmentId);

    const document = ensureDocumentIsAccessible(
      await documentRepository.findById(documentId),
    );

    if (document.contractId !== contractId) {
      throw new Error("Document not found");
    }

    if (
      contractAmendmentId !== undefined &&
      document.contractAmendmentId !== contractAmendmentId
    ) {
      throw new Error("Document not found");
    }

    return document;
  },

  async archive(
    contractId: string,
    documentId: string,
    actorUserId: string,
    contractAmendmentId?: string,
  ) {
    const document = await this.findById(contractId, documentId, contractAmendmentId);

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
        status: archivedDocument.status,
      },
    });

    return archivedDocument;
  },

  async softDelete(
    contractId: string,
    documentId: string,
    actorUserId: string,
    contractAmendmentId?: string,
  ) {
    const document = await this.findById(contractId, documentId, contractAmendmentId);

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
        status: deletedDocument.status,
      },
    });

    return deletedDocument;
  },

  async replace(
    contractId: string,
    documentId: string,
    data: ReplaceDocumentInput,
    actorUserId: string,
    contractAmendmentId?: string,
  ) {
    const document = await this.findById(contractId, documentId, contractAmendmentId);

    if (
      document.type === DocumentType.CONTRACT_AMENDMENT &&
      !document.contractAmendmentId
    ) {
      throw new Error("Document type requires a contractAmendmentId");
    }

    if (
      document.type === DocumentType.CONTRACT_AMENDMENT &&
      document.contractAmendmentId
    ) {
      const activeMainDocument =
        await documentRepository.findActiveAmendmentMainDocument(
          document.contractAmendmentId,
        );

      if (activeMainDocument && activeMainDocument.id !== document.id) {
        throw new Error("Contract amendment already has an active main document");
      }
    }

    if (
      document.status === DocumentStatus.REPLACED ||
      document.status === DocumentStatus.DELETED
    ) {
      throw new Error("Document cannot be replaced");
    }

    const nextDocument = await documentRepository
      .replace(document.id, actorUserId, data)
      .catch(mapActiveAmendmentDocumentConstraint);

    await auditLogRepository.create({
      entityType: AuditEntityType.DOCUMENT,
      entityId: document.id,
      action: AuditAction.UPDATE,
      userId: actorUserId,
      description: "Document replaced",
      changes: {
        replacedByDocumentId: nextDocument.id,
      },
    });

    return nextDocument;
  },
};
