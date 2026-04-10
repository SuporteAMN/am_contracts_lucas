import test from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcrypt";
import request from "supertest";
import {
  ContractStatus,
  ContractType,
  PartnerType,
  ProcurementModality,
  ProcurementStatus,
  Role,
} from "../generated/prisma/enums.js";
import { prisma } from "../config/prisma.js";
import { app } from "../app.js";

const adminEmail = `admin.domain.${Date.now()}@contracts.local`;
const adminPassword = "Admin@123";
const suffix = Date.now();

test("admin can execute domain write operations", async (t) => {
  const passwordHash = await bcrypt.hash(adminPassword, 10);
  const defaultPartnerName =
    process.env.DEFAULT_CONTRACTING_PARTNER_NAME ??
    "Associação Abrigo do Marinheiro - AMN";

  const admin = await prisma.user.create({
    data: {
      name: "Admin Domain",
      email: adminEmail,
      passwordHash,
      role: Role.ADMIN,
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
        userId: admin.id,
      },
    });

    await prisma.contract.deleteMany({
      where: {
        contractNumber: {
          startsWith: `CT-ADMIN-${suffix}`,
        },
      },
    });

    await prisma.procurementProcess.deleteMany({
      where: {
        number: {
          startsWith: `PROC-ADMIN-${suffix}`,
        },
      },
    });

    await prisma.product.deleteMany({
      where: {
        name: {
          startsWith: `Servico Admin ${suffix}`,
        },
      },
    });

    await prisma.partner.deleteMany({
      where: {
        name: {
          startsWith: `Parceiro Admin ${suffix}`,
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

    await prisma.user.deleteMany({
      where: {
        id: admin.id,
      },
    });

    await prisma.$disconnect();
  });

  const loginResponse = await request(app).post("/auth/login").send({
    email: adminEmail,
    password: adminPassword,
  });

  assert.equal(loginResponse.status, 200);
  const token = loginResponse.body.accessToken as string;

  const createPartnerResponse = await request(app)
    .post("/partners")
    .set("Authorization", `Bearer ${token}`)
    .send({
      name: `Parceiro Admin ${suffix}`,
      type: PartnerType.OPERADORA,
      cnpj: "11.444.777/0001-61",
    });

  assert.equal(createPartnerResponse.status, 201);

  const createProductResponse = await request(app)
    .post("/products")
    .set("Authorization", `Bearer ${token}`)
    .send({
      name: `Servico Admin ${suffix}`,
      category: "SERVICO",
    });

  assert.equal(createProductResponse.status, 201);

  const suggestNumberResponse = await request(app)
    .get("/contracts/suggest-number")
    .set("Authorization", `Bearer ${token}`);

  assert.equal(suggestNumberResponse.status, 200);
  assert.equal(typeof suggestNumberResponse.body.contractNumber, "string");

  const processNumber = `PROC-ADMIN-${suffix}`;
  const createProcurementResponse = await request(app)
    .post("/procurement-processes")
    .set("Authorization", `Bearer ${token}`)
    .send({
      number: processNumber,
      title: "Certame criado por admin",
      modality: ProcurementModality.TENDER,
      status: ProcurementStatus.PLANNED,
    });

  assert.equal(createProcurementResponse.status, 201);

  const processId = createProcurementResponse.body.id as string;

  const updateProcurementResponse = await request(app)
    .put(`/procurement-processes/${processId}`)
    .set("Authorization", `Bearer ${token}`)
    .send({
      status: ProcurementStatus.PUBLISHED,
      publishedAt: "2026-02-10T00:00:00.000Z",
    });

  assert.equal(updateProcurementResponse.status, 200);
  assert.equal(updateProcurementResponse.body.status, ProcurementStatus.PUBLISHED);

  const contractNumber = `CT-ADMIN-${suffix}`;
  const createContractResponse = await request(app)
    .post("/contracts")
    .set("Authorization", `Bearer ${token}`)
    .send({
      contractNumber,
      title: "Contrato criado por admin",
      contractType: ContractType.PRINCIPAL,
      status: ContractStatus.ATIVO,
      startDate: "2026-03-01T00:00:00.000Z",
      endDate: "2026-12-31T00:00:00.000Z",
    });

  assert.equal(createContractResponse.status, 201);

  const contractId = createContractResponse.body.id as string;

  const updateContractResponse = await request(app)
    .put(`/contracts/${contractId}`)
    .set("Authorization", `Bearer ${token}`)
    .send({
      title: "Contrato atualizado por admin",
      notes: "Atualizacao de teste pelo perfil administrador.",
    });

  assert.equal(updateContractResponse.status, 200);
  assert.equal(updateContractResponse.body.title, "Contrato atualizado por admin");
});
