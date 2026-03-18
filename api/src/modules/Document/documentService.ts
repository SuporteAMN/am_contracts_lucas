import {
  AuditAction,
  AuditEntityType,
  ContractEventType,
  DocumentStatus,
  DocumentType,
  ReferenceType,
} from "../../generated/prisma/enums.js";
import { auditLogRepository } from "../AuditLog/auditLogRepository.js";
import { contractEventRepository } from "../ContractEvent/contractEventRepository.js";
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
  amendmentId?: string | undefined,
) {
  const requiresAmendment =
    type === DocumentType.CONTRACT_AMENDMENT ||
    type === DocumentType.AMENDMENT_ATTACHMENT;

  const forbidsAmendment =
    type === DocumentType.CONTRACT || type === DocumentType.CONTRACT_ATTACHMENT;

  if (requiresAmendment && !amendmentId) {
    throw new Error("Document type requires an amendmentId");
  }

  if (forbidsAmendment && amendmentId) {
    throw new Error("Document type cannot have an amendmentId");
  }
}

async function validateContractAndAmendment(
  contractId: string,
  amendmentId?: string | undefined,
) {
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

async function ensureSingleActiveAmendmentDocument(
  amendmentId: string,
  documentType: DocumentType,
) {
  if (documentType !== DocumentType.CONTRACT_AMENDMENT) {
    return;
  }

  const existingDocument =
    await documentRepository.findActiveAmendmentMainDocument(amendmentId);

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
    amendmentId?: string,
  ) {
    validateDocumentContext(data.type, amendmentId);
    const { contract, amendment } = await validateContractAndAmendment(
      contractId,
      amendmentId,
    );

    if (amendmentId) {
      await ensureSingleActiveAmendmentDocument(amendmentId, data.type);
    }

    const document = await documentRepository
      .create({
        contractId,
        uploadedByUserId,
        ...(amendmentId !== undefined && { amendmentId }),
        ...data,
      })
      .catch(mapActiveAmendmentDocumentConstraint);

    await Promise.all([
      auditLogRepository.create({
        entityType: AuditEntityType.DOCUMENT,
        entityId: document.id,
        action: AuditAction.CREATE,
        userId: uploadedByUserId,
        description: "Document created",
        changes: {
          contractId: document.contractId,
          amendmentId: document.amendmentId,
          type: document.type,
          status: document.status,
        },
      }),
      contractEventRepository.create({
        contractId,
        type: ContractEventType.DOCUMENT_ATTACHED,
        referenceType: ReferenceType.DOCUMENT,
        referenceId: document.id,
        description: amendment
          ? `Documento formal anexado ao aditivo A-${String(
              amendment.amendmentNumber,
            ).padStart(3, "0")} do contrato ${
              contract.contractNumber ?? contract.id
            }.`
          : `Documento anexado ao contrato ${
              contract.contractNumber ?? contract.id
            }.`,
      }),
    ]);

    return document;
  },

  async listByContractId(contractId: string) {
    await validateContractAndAmendment(contractId);
    return documentRepository.findAllByContractId(contractId);
  },

  async listByAmendmentId(contractId: string, amendmentId: string) {
    await validateContractAndAmendment(contractId, amendmentId);
    return documentRepository.findAllByAmendmentId(contractId, amendmentId);
  },

  async findById(contractId: string, documentId: string, amendmentId?: string) {
    await validateContractAndAmendment(contractId, amendmentId);

    const document = ensureDocumentIsAccessible(
      await documentRepository.findById(documentId),
    );

    if (document.contractId !== contractId) {
      throw new Error("Document not found");
    }

    if (amendmentId !== undefined && document.amendmentId !== amendmentId) {
      throw new Error("Document not found");
    }

    return document;
  },

  async archive(
    contractId: string,
    documentId: string,
    actorUserId: string,
    amendmentId?: string,
  ) {
    const document = await this.findById(contractId, documentId, amendmentId);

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
    amendmentId?: string,
  ) {
    const document = await this.findById(contractId, documentId, amendmentId);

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
    amendmentId?: string,
  ) {
    const document = await this.findById(contractId, documentId, amendmentId);

    if (
      document.type === DocumentType.CONTRACT_AMENDMENT &&
      !document.amendmentId
    ) {
      throw new Error("Document type requires an amendmentId");
    }

    if (document.type === DocumentType.CONTRACT_AMENDMENT && document.amendmentId) {
      const activeMainDocument =
        await documentRepository.findActiveAmendmentMainDocument(
          document.amendmentId,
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
