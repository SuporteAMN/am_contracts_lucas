import test from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcrypt";
import request from "supertest";
import {
  AmendmentAdjustmentType,
  ContractEventType,
  PartnerType,
  Role,
} from "../generated/prisma/enums.js";
import { prisma } from "../config/prisma.js";
import { app } from "../app.js";

const editorEmail = `editor.amendments.${Date.now()}@contracts.local`;
const editorPassword = "Editor@123";
const contractNumber = `CT-${Date.now()}`;
const pdfBuffer = Buffer.from("%PDF-1.4\n% Amendment flow test\n", "utf-8");
const institutionalPartnerName = "Associação Abrigo do Marinheiro - AMN";

test("contract amendment flow applies structured adjustments and records events", async (t) => {
  const passwordHash = await bcrypt.hash(editorPassword, 10);

  const editor = await prisma.user.create({
    data: {
      name: "Editor Amendments",
      email: editorEmail,
      passwordHash,
      role: Role.EDITOR,
      active: true,
      mustChangePassword: false,
      passwordChangedAt: new Date(),
    },
  });

  let createdInstitutionalPartner = false;
  let institutionalPartner = await prisma.partner.findFirst({
    where: { name: institutionalPartnerName },
  });

  if (!institutionalPartner) {
    institutionalPartner = await prisma.partner.create({
      data: {
        name: institutionalPartnerName,
        type: PartnerType.ENTIDADE,
        active: true,
      },
    });
    createdInstitutionalPartner = true;
  }

  let createdContractId: string | null = null;
  let createdAmendmentId: string | null = null;
  let createdContractDocumentId: string | null = null;
  let createdAmendmentDocumentId: string | null = null;

  t.after(async () => {
    await prisma.auditLog.deleteMany({
      where: {
        OR: [
          { userId: editor.id },
          ...(createdContractId ? [{ entityId: createdContractId }] : []),
          ...(createdAmendmentId ? [{ entityId: createdAmendmentId }] : []),
          ...(createdContractDocumentId ? [{ entityId: createdContractDocumentId }] : []),
          ...(createdAmendmentDocumentId ? [{ entityId: createdAmendmentDocumentId }] : []),
        ],
      },
    });

    if (createdContractId) {
      await prisma.contract.deleteMany({
        where: { id: createdContractId },
      });
    }

    await prisma.user.deleteMany({
      where: { id: editor.id },
    });

    if (createdInstitutionalPartner) {
      await prisma.partner.deleteMany({
        where: { id: institutionalPartner!.id },
      });
    }

    await prisma.$disconnect();
  });

  const loginResponse = await request(app).post("/auth/login").send({
    email: editorEmail,
    password: editorPassword,
  });

  assert.equal(loginResponse.status, 200);
  const editorToken = loginResponse.body.accessToken as string;

  const contractResponse = await request(app)
    .post("/contracts")
    .set("Authorization", `Bearer ${editorToken}`)
    .send({
      contractNumber,
      title: "Contrato institucional com aditivo",
      description: "Contrato principal para validar o fluxo de aditivos.",
      contractType: "PRINCIPAL",
      startDate: "2026-01-01T00:00:00.000Z",
      endDate: "2026-12-31T00:00:00.000Z",
      currentValue: 100000,
      signatureDate: "2026-01-01T00:00:00.000Z",
      notes: "Contrato inicial do fluxo de testes.",
    });

  assert.equal(contractResponse.status, 201);
  createdContractId = contractResponse.body.id;

  const partiesResponse = await request(app)
    .get(`/contracts/${createdContractId}/parties`)
    .set("Authorization", `Bearer ${editorToken}`);

  assert.equal(partiesResponse.status, 200);
  assert.equal(partiesResponse.body.length, 1);
  assert.equal(partiesResponse.body[0].partner.name, institutionalPartnerName);
  assert.equal(partiesResponse.body[0].role, "CONTRATANTE");
  assert.equal(partiesResponse.body[0].isPrimary, true);
  assert.equal(partiesResponse.body[0].signOrder, 1);

  const contractDocumentResponse = await request(app)
    .post(`/contracts/${createdContractId}/documents`)
    .set("Authorization", `Bearer ${editorToken}`)
    .field("type", "ORIGINAL_CONTRACT")
    .field("notes", "Documento original do contrato")
    .attach("file", pdfBuffer, {
      filename: "contrato-original.pdf",
      contentType: "application/pdf",
    });

  assert.equal(contractDocumentResponse.status, 201);
  createdContractDocumentId = contractDocumentResponse.body.id;

  const amendmentResponse = await request(app)
    .post(`/contracts/${createdContractId}/amendments`)
    .set("Authorization", `Bearer ${editorToken}`)
    .send({
      amendmentNumber: 3,
      signatureDate: "2026-12-10T00:00:00.000Z",
      notes: "Fluxo principal de teste",
      adjustments: [
        {
          adjustType: AmendmentAdjustmentType.TERM_EXTENSION,
          effectiveDate: "2026-12-15T00:00:00.000Z",
          newEndDate: "2027-12-31T00:00:00.000Z",
          reason: "Prorrogação anual do instrumento",
        },
        {
          adjustType: AmendmentAdjustmentType.PRICE_ADJUSTMENT,
          effectiveDate: "2026-12-15T00:00:00.000Z",
          percentage: 12,
          notes: "Reajuste anual registrado como marco histórico",
        },
      ],
    });

  assert.equal(amendmentResponse.status, 201);
  createdAmendmentId = amendmentResponse.body.id;
  assert.equal(amendmentResponse.body.adjustments.length, 2);

  const updatedAmendmentResponse = await request(app)
    .put(`/contracts/${createdContractId}/amendments/${createdAmendmentId}`)
    .set("Authorization", `Bearer ${editorToken}`)
    .send({
      amendmentNumber: 4,
      signatureDate: "2026-12-11T00:00:00.000Z",
      notes: "Aditivo reformulado durante a homologação",
      adjustments: [
        {
          adjustType: AmendmentAdjustmentType.TERM_EXTENSION,
          effectiveDate: "2026-12-20T00:00:00.000Z",
          newEndDate: "2028-01-31T00:00:00.000Z",
          reason: "Nova prorrogação consolidada",
        },
      ],
    });

  assert.equal(updatedAmendmentResponse.status, 200);
  assert.equal(updatedAmendmentResponse.body.amendmentNumber, 4);
  assert.equal(updatedAmendmentResponse.body.adjustments.length, 1);

  const updatedContractResponse = await request(app)
    .get(`/contracts/${createdContractId}`)
    .set("Authorization", `Bearer ${editorToken}`);

  assert.equal(updatedContractResponse.status, 200);
  assert.equal(
    updatedContractResponse.body.endDate,
    "2028-01-31T00:00:00.000Z",
  );
  assert.equal(Number(updatedContractResponse.body.currentValue), 100000);

  const amendmentDocumentResponse = await request(app)
    .post(`/contracts/${createdContractId}/amendments/${createdAmendmentId}/documents`)
    .set("Authorization", `Bearer ${editorToken}`)
    .field("type", "AMENDMENT")
    .field("notes", "Documento formal do aditivo A-003")
    .attach("file", pdfBuffer, {
      filename: "aditivo-a003.pdf",
      contentType: "application/pdf",
    });

  assert.equal(amendmentDocumentResponse.status, 201);
  createdAmendmentDocumentId = amendmentDocumentResponse.body.id;

  const eventsResponse = await request(app)
    .get(`/contracts/${createdContractId}/events`)
    .set("Authorization", `Bearer ${editorToken}`);

  assert.equal(eventsResponse.status, 200);
  assert.ok(
    eventsResponse.body.some(
      (event: { type: string }) => event.type === ContractEventType.CONTRACT_CREATED,
    ),
  );
  assert.ok(
    eventsResponse.body.some(
      (event: { type: string }) => event.type === ContractEventType.AMENDMENT_CREATED,
    ),
  );
  assert.ok(
    eventsResponse.body.some(
      (event: { type: string; description: string }) =>
        event.type === ContractEventType.CONTRACT_RENEWED &&
        event.description.includes("Prazo contratual"),
    ),
  );
  assert.ok(
    eventsResponse.body.some(
      (event: { type: string; description: string }) =>
        event.type === ContractEventType.AMENDMENT_APPLIED &&
        (event.description.includes("reaplicado") ||
          event.description.includes("Prazo contratual")),
    ),
  );
  assert.ok(
    eventsResponse.body.filter(
      (event: { type: string }) => event.type === ContractEventType.DOCUMENT_ATTACHED,
    ).length >= 2,
  );
});
