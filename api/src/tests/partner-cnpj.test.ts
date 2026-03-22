import test from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcrypt";
import request from "supertest";
import { Role } from "../generated/prisma/enums.js";
import { prisma } from "../config/prisma.js";
import { app } from "../app.js";

const editorEmail = `editor.partner.${Date.now()}@contracts.local`;
const editorPassword = "Editor@123";

test("partner CNPJ is validated locally and kept unique", async (t) => {
  const passwordHash = await bcrypt.hash(editorPassword, 10);

  const editor = await prisma.user.create({
    data: {
      name: "Editor Partner",
      email: editorEmail,
      passwordHash,
      role: Role.EDITOR,
      active: true,
      mustChangePassword: false,
      passwordChangedAt: new Date(),
    },
  });

  t.after(async () => {
    await prisma.auditLog.deleteMany({
      where: {
        userId: editor.id,
      },
    });

    await prisma.partner.deleteMany({
      where: {
        name: {
          startsWith: "Parceiro CNPJ Teste",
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
  const token = loginResponse.body.accessToken as string;

  const invalidCnpjResponse = await request(app)
    .post("/partners")
    .set("Authorization", `Bearer ${token}`)
    .send({
      name: "Parceiro CNPJ Teste Invalido",
      type: "OPERADORA",
      cnpj: "11.111.111/1111-11",
    });

  assert.equal(invalidCnpjResponse.status, 400);

  const createPartnerResponse = await request(app)
    .post("/partners")
    .set("Authorization", `Bearer ${token}`)
    .send({
      name: "Parceiro CNPJ Teste A",
      type: "OPERADORA",
      cnpj: "11.444.777/0001-61",
    });

  assert.equal(createPartnerResponse.status, 201);
  assert.equal(createPartnerResponse.body.cnpj, "11444777000161");

  const duplicateCnpjResponse = await request(app)
    .post("/partners")
    .set("Authorization", `Bearer ${token}`)
    .send({
      name: "Parceiro CNPJ Teste B",
      type: "SEGURADORA",
      cnpj: "11444777000161",
    });

  assert.equal(duplicateCnpjResponse.status, 409);
  assert.equal(duplicateCnpjResponse.body.message, "Já existe um parceiro com este CNPJ.");
});
