import test from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcrypt";
import request from "supertest";
import {
  AuditEntityType,
  PartnerType,
  ProcurementModality,
  ProcurementStatus,
  Role,
} from "../generated/prisma/enums.js";
import { prisma } from "../config/prisma.js";
import { app } from "../app.js";

const editorEmail = `editor.procurement.${Date.now()}@contracts.local`;
const editorPassword = "Editor@123";

test("procurement process lifecycle and contract linkage rules", async (t) => {
  const passwordHash = await bcrypt.hash(editorPassword, 10);
  const defaultPartnerName =
    process.env.DEFAULT_CONTRACTING_PARTNER_NAME ??
    "Associação Abrigo do Marinheiro - AMN";

  const editor = await prisma.user.create({
    data: {
      name: "Editor Procurement",
      email: editorEmail,
      passwordHash,
      role: Role.EDITOR,
      active: true,
      mustChangePassword: false,
      passwordChangedAt: new Date(),
    },
  });

  const defaultPartner = await prisma.partner.findFirst({
    where: {
      name: defaultPartnerName,
    },
  });

  if (!defaultPartner) {
    await prisma.partner.create({
      data: {
        name: defaultPartnerName,
        type: PartnerType.ENTIDADE,
        active: true,
      },
    });
  } else if (!defaultPartner.active || defaultPartner.type !== PartnerType.ENTIDADE) {
    await prisma.partner.update({
      where: {
        id: defaultPartner.id,
      },
      data: {
        active: true,
        type: PartnerType.ENTIDADE,
      },
    });
  }

  const defaultPartnerCreated = !defaultPartner;

  t.after(async () => {
    await prisma.auditLog.deleteMany({
      where: {
        OR: [{ userId: editor.id }],
      },
    });

    await prisma.contract.deleteMany({
      where: {
        contractNumber: {
          startsWith: "CT-PROC-",
        },
      },
    });

    await prisma.contractParty.deleteMany({
      where: {
        partner: {
          name: defaultPartnerName,
        },
      },
    });

    if (defaultPartnerCreated) {
      await prisma.partner.deleteMany({
        where: {
          name: defaultPartnerName,
        },
      });
    }

    await prisma.procurementProcess.deleteMany({
      where: {
        number: {
          startsWith: "PROC-",
        },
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

  const invalidPublishedResponse = await request(app)
    .post("/procurement-processes")
    .set("Authorization", `Bearer ${editorToken}`)
    .send({
      number: `PROC-${Date.now()}-INVALID`,
      title: "Processo sem data de publicacao",
      modality: ProcurementModality.TENDER,
      status: ProcurementStatus.PUBLISHED,
    });

  assert.equal(invalidPublishedResponse.status, 400);
  assert.equal(
    invalidPublishedResponse.body.message,
    "A data de publicação é obrigatória para o status atual.",
  );

  const processNumber = `PROC-${Date.now()}`;
  const createResponse = await request(app)
    .post("/procurement-processes")
    .set("Authorization", `Bearer ${editorToken}`)
    .send({
      number: processNumber,
      title: "Certame para teste de fluxo",
      modality: ProcurementModality.TENDER,
      status: ProcurementStatus.PLANNED,
    });

  assert.equal(createResponse.status, 201);

  const processId = createResponse.body.id as string;

  const invalidTransitionResponse = await request(app)
    .put(`/procurement-processes/${processId}`)
    .set("Authorization", `Bearer ${editorToken}`)
    .send({
      status: ProcurementStatus.AWARDED,
      publishedAt: "2026-01-10T00:00:00.000Z",
      openedAt: "2026-01-12T00:00:00.000Z",
    });

  assert.equal(invalidTransitionResponse.status, 400);
  assert.equal(
    invalidTransitionResponse.body.message,
    "Transição de status do certame inválida.",
  );

  const publishedResponse = await request(app)
    .put(`/procurement-processes/${processId}`)
    .set("Authorization", `Bearer ${editorToken}`)
    .send({
      status: ProcurementStatus.PUBLISHED,
      publishedAt: "2026-01-10T00:00:00.000Z",
    });

  assert.equal(publishedResponse.status, 200);
  assert.equal(publishedResponse.body.status, ProcurementStatus.PUBLISHED);

  const openResponse = await request(app)
    .put(`/procurement-processes/${processId}`)
    .set("Authorization", `Bearer ${editorToken}`)
    .send({
      status: ProcurementStatus.OPEN,
      openedAt: "2026-01-12T00:00:00.000Z",
    });

  assert.equal(openResponse.status, 200);
  assert.equal(openResponse.body.status, ProcurementStatus.OPEN);

  const forbiddenNumberChangeResponse = await request(app)
    .put(`/procurement-processes/${processId}`)
    .set("Authorization", `Bearer ${editorToken}`)
    .send({
      number: `${processNumber}-ALTERADO`,
    });

  assert.equal(forbiddenNumberChangeResponse.status, 400);
  assert.equal(
    forbiddenNumberChangeResponse.body.message,
    "O número não pode ser alterado após o status Aberto.",
  );

  const evaluationResponse = await request(app)
    .put(`/procurement-processes/${processId}`)
    .set("Authorization", `Bearer ${editorToken}`)
    .send({
      status: ProcurementStatus.EVALUATION,
    });

  assert.equal(evaluationResponse.status, 200);

  const awardedResponse = await request(app)
    .put(`/procurement-processes/${processId}`)
    .set("Authorization", `Bearer ${editorToken}`)
    .send({
      status: ProcurementStatus.AWARDED,
    });

  assert.equal(awardedResponse.status, 200);

  const approvedWithoutHomologationResponse = await request(app)
    .put(`/procurement-processes/${processId}`)
    .set("Authorization", `Bearer ${editorToken}`)
    .send({
      status: ProcurementStatus.APPROVED,
    });

  assert.equal(approvedWithoutHomologationResponse.status, 400);
  assert.equal(
    approvedWithoutHomologationResponse.body.message,
    "A data de aprovação é obrigatória para o status atual.",
  );

  const approvedResponse = await request(app)
    .put(`/procurement-processes/${processId}`)
    .set("Authorization", `Bearer ${editorToken}`)
    .send({
      status: ProcurementStatus.APPROVED,
      homologatedAt: "2026-01-20T00:00:00.000Z",
    });

  assert.equal(approvedResponse.status, 200);
  assert.equal(approvedResponse.body.status, ProcurementStatus.APPROVED);

  const closedResponse = await request(app)
    .put(`/procurement-processes/${processId}`)
    .set("Authorization", `Bearer ${editorToken}`)
    .send({
      status: ProcurementStatus.CLOSED,
    });

  assert.equal(closedResponse.status, 200);
  assert.equal(closedResponse.body.status, ProcurementStatus.CLOSED);

  const contractOnClosedResponse = await request(app)
    .post("/contracts")
    .set("Authorization", `Bearer ${editorToken}`)
    .send({
      contractNumber: `CT-PROC-${Date.now()}`,
      title: "Contrato vinculado a certame fechado",
      contractType: "PRINCIPAL",
      startDate: "2026-02-01T00:00:00.000Z",
      endDate: "2026-12-31T00:00:00.000Z",
      procurementProcessId: processId,
    });

  assert.equal(contractOnClosedResponse.status, 201);

  const cancelledProcessResponse = await request(app)
    .post("/procurement-processes")
    .set("Authorization", `Bearer ${editorToken}`)
    .send({
      number: `PROC-${Date.now()}-CANCELLED`,
      title: "Certame cancelado",
      modality: ProcurementModality.QUOTATION,
      status: ProcurementStatus.CANCELLED,
      publishedAt: "2026-01-05T00:00:00.000Z",
    });

  assert.equal(cancelledProcessResponse.status, 201);

  const contractOnCancelledResponse = await request(app)
    .post("/contracts")
    .set("Authorization", `Bearer ${editorToken}`)
    .send({
      contractNumber: `CT-PROC-${Date.now()}-CANCELLED`,
      title: "Contrato vinculado a certame cancelado",
      contractType: "PRINCIPAL",
      startDate: "2026-02-01T00:00:00.000Z",
      endDate: "2026-12-31T00:00:00.000Z",
      procurementProcessId: cancelledProcessResponse.body.id,
    });

  assert.equal(contractOnCancelledResponse.status, 400);
  assert.equal(
    contractOnCancelledResponse.body.message,
    "Contratos não podem ser vinculados a certames cancelados.",
  );

  const auditEntries = await prisma.auditLog.findMany({
    where: {
      entityId: processId,
      entityType: AuditEntityType.PROCUREMENT_PROCESS,
    },
    orderBy: {
      timestamp: "asc",
    },
  });

  assert.ok(auditEntries.length >= 2);
  assert.equal((auditEntries[0]?.changes as { number?: string } | null)?.number, processNumber);
  assert.equal(
    (auditEntries[auditEntries.length - 1]?.changes as { number?: string } | null)?.number,
    processNumber,
  );
});
