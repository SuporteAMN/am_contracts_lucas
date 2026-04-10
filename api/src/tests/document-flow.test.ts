import test from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcrypt";
import request from "supertest";
import {
  ContractStatus,
  ContractType,
  Role,
} from "../generated/prisma/enums.js";
import { prisma } from "../config/prisma.js";
import { app } from "../app.js";
import { auditLogService } from "../modules/AuditLog/auditLogService.js";

const editorEmail = `editor.documents.${Date.now()}@contracts.local`;
const editorPassword = "Editor@123";
const contractNumber = `CT-${Date.now()}`;
const pdfBuffer = Buffer.from("%PDF-1.4\n% Document test\n", "utf-8");

test("document flow for contract and amendment", async (t) => {
  const passwordHash = await bcrypt.hash(editorPassword, 10);

  const editor = await prisma.user.create({
    data: {
      name: "Editor Documents",
      email: editorEmail,
      passwordHash,
      role: Role.EDITOR,
      active: true,
      mustChangePassword: false,
      passwordChangedAt: new Date(),
    },
  });

  const contract = await prisma.contract.create({
    data: {
      contractNumber,
      title: "Contrato para teste de documentos",
      contractType: ContractType.PRINCIPAL,
      status: ContractStatus.ATIVO,
      startDate: new Date("2026-01-01T00:00:00.000Z"),
      endDate: new Date("2026-12-31T00:00:00.000Z"),
    },
  });

  const amendment = await prisma.amendment.create({
    data: {
      contractId: contract.id,
      amendmentNumber: 1,
      signatureDate: new Date("2026-06-01T00:00:00.000Z"),
      notes: "Prorrogação do prazo contratual.",
    },
  });

  t.after(async () => {
    await prisma.auditLog.deleteMany({
      where: {
        OR: [
          { userId: editor.id },
          { entityId: contract.id },
          { entityId: amendment.id },
        ],
      },
    });

    await prisma.contract.deleteMany({
      where: {
        id: contract.id,
      },
    });

    await prisma.user.deleteMany({
      where: {
        id: editor.id,
      },
    });

    await prisma.$disconnect();
  });

  const loginResponse = await request(app).post("/auth/login").send({
    email: editorEmail,
    password: editorPassword,
  });

  assert.equal(loginResponse.status, 200);
  const editorToken = loginResponse.body.accessToken as string;

  const invalidTextDocumentResponse = await request(app)
    .post(`/contracts/${contract.id}/documents`)
    .set("Authorization", `Bearer ${editorToken}`)
    .field("type", "ORIGINAL_CONTRACT")
    .attach("file", Buffer.from("invalid"), {
      filename: "contrato.txt",
      contentType: "text/plain",
    });

  assert.equal(invalidTextDocumentResponse.status, 400);

  const fakePdfDocumentResponse = await request(app)
    .post(`/contracts/${contract.id}/documents`)
    .set("Authorization", `Bearer ${editorToken}`)
    .field("type", "ORIGINAL_CONTRACT")
    .attach("file", Buffer.from("not-a-pdf"), {
      filename: "contrato.pdf",
      contentType: "application/pdf",
    });

  assert.equal(fakePdfDocumentResponse.status, 400);
  assert.equal(fakePdfDocumentResponse.body.message, "Invalid PDF file");

  const contractDocumentResponse = await request(app)
    .post(`/contracts/${contract.id}/documents`)
    .set("Authorization", `Bearer ${editorToken}`)
    .field("type", "ORIGINAL_CONTRACT")
    .field("notes", "Contrato principal assinado")
    .attach("file", pdfBuffer, {
      filename: "contrato.pdf",
      contentType: "application/pdf",
    });

  assert.equal(contractDocumentResponse.status, 201);
  assert.equal(contractDocumentResponse.body.contractId, contract.id);
  assert.equal(contractDocumentResponse.body.amendmentId, null);

  const amendmentDocumentResponse = await request(app)
    .post(`/contracts/${contract.id}/amendments/${amendment.id}/documents`)
    .set("Authorization", `Bearer ${editorToken}`)
    .field("type", "AMENDMENT")
    .field("notes", "Primeiro termo aditivo assinado")
    .attach("file", pdfBuffer, {
      filename: "aditivo-1.pdf",
      contentType: "application/pdf",
    });

  assert.equal(amendmentDocumentResponse.status, 201);
  assert.equal(amendmentDocumentResponse.body.amendmentId, amendment.id);
  assert.equal(amendmentDocumentResponse.body.status, "ACTIVE");

  const duplicatedMainAmendmentDocumentResponse = await request(app)
    .post(`/contracts/${contract.id}/amendments/${amendment.id}/documents`)
    .set("Authorization", `Bearer ${editorToken}`)
    .field("type", "AMENDMENT")
    .attach("file", pdfBuffer, {
      filename: "aditivo-1-v2.pdf",
      contentType: "application/pdf",
    });

  assert.equal(duplicatedMainAmendmentDocumentResponse.status, 409);
  assert.equal(
    duplicatedMainAmendmentDocumentResponse.body.message,
    "Contract amendment already has an active main document",
  );

  const replaceAmendmentDocumentResponse = await request(app)
    .post(
      `/contracts/${contract.id}/amendments/${amendment.id}/documents/${amendmentDocumentResponse.body.id}/replace`,
    )
    .set("Authorization", `Bearer ${editorToken}`)
    .field("notes", "Documento substituto do aditivo")
    .attach("file", pdfBuffer, {
      filename: "aditivo-1-substituto.pdf",
      contentType: "application/pdf",
    });

  assert.equal(replaceAmendmentDocumentResponse.status, 201);
  assert.equal(replaceAmendmentDocumentResponse.body.status, "ACTIVE");

  const previousAmendmentDocument = await prisma.document.findUnique({
    where: {
      id: amendmentDocumentResponse.body.id,
    },
  });

  assert.ok(previousAmendmentDocument);
  assert.equal(previousAmendmentDocument.status, "REPLACED");
  assert.equal(
    previousAmendmentDocument.replacedByDocumentId,
    replaceAmendmentDocumentResponse.body.id,
  );

  const archiveContractDocumentResponse = await request(app)
    .patch(`/contracts/${contract.id}/documents/${contractDocumentResponse.body.id}/archive`)
    .set("Authorization", `Bearer ${editorToken}`);

  assert.equal(archiveContractDocumentResponse.status, 200);
  assert.equal(archiveContractDocumentResponse.body.status, "ARCHIVED");

  const deleteReplacementDocumentResponse = await request(app)
    .patch(
      `/contracts/${contract.id}/amendments/${amendment.id}/documents/${replaceAmendmentDocumentResponse.body.id}/delete`,
    )
    .set("Authorization", `Bearer ${editorToken}`);

  assert.equal(deleteReplacementDocumentResponse.status, 200);
  assert.equal(deleteReplacementDocumentResponse.body.status, "DELETED");

  const amendmentDocumentsResponse = await request(app)
    .get(`/contracts/${contract.id}/amendments/${amendment.id}/documents`)
    .set("Authorization", `Bearer ${editorToken}`);

  assert.equal(amendmentDocumentsResponse.status, 200);
  assert.equal(amendmentDocumentsResponse.body.length, 1);
  assert.equal(amendmentDocumentsResponse.body[0].status, "REPLACED");

  const contractDownloadResponse = await request(app)
    .get(`/contracts/${contract.id}/documents/${contractDocumentResponse.body.id}/file`)
    .set("Authorization", `Bearer ${editorToken}`);

  assert.equal(contractDownloadResponse.status, 200);
  assert.equal(contractDownloadResponse.headers["content-type"], "application/pdf");

  const documentAuditEntries = await prisma.auditLog.findMany({
    where: {
      entityType: "DOCUMENT",
      userId: editor.id,
    },
    orderBy: {
      timestamp: "asc",
    },
  });

  assert.ok(
    documentAuditEntries.some(
      (entry) =>
        (entry.changes as { originalFileName?: string } | null)?.originalFileName ===
        "contrato.pdf",
    ),
  );
  assert.ok(
    documentAuditEntries.some(
      (entry) =>
        (entry.changes as { replacementOriginalFileName?: string } | null)
          ?.replacementOriginalFileName === "aditivo-1-substituto.pdf",
    ),
  );

  const legacyDocumentLog = await prisma.auditLog.create({
    data: {
      entityType: "DOCUMENT",
      entityId: contractDocumentResponse.body.id,
      action: "UPLOAD",
      userId: editor.id,
      description: "Legacy document log without human-readable identifiers",
      changes: {
        status: "ACTIVE",
      },
    },
  });

  const enrichedAuditLogs = await auditLogService.list({
    entityType: "DOCUMENT",
    userId: editor.id,
    limit: 50,
  });

  const enrichedLegacyLog = enrichedAuditLogs.find((entry) => entry.id === legacyDocumentLog.id);
  const enrichedChanges = enrichedLegacyLog?.changes as
    | { type?: string; contractNumber?: string }
    | undefined;

  assert.equal(enrichedChanges?.type, "ORIGINAL_CONTRACT");
  assert.equal(enrichedChanges?.contractNumber, contract.contractNumber);
});
