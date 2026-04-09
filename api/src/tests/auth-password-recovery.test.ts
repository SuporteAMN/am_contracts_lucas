import test from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcrypt";
import request from "supertest";
import { Role } from "../generated/prisma/enums.js";
import { prisma } from "../config/prisma.js";
import { app } from "../app.js";
import { mailService } from "../utils/mailService.js";

const recoveryEmail = `recovery.${Date.now()}@contracts.local`;
const currentPassword = "Atual@123";
const nextPassword = "Nova@123";

test("password recovery sends token by email and allows redefining the password", async (t) => {
  mailService.clearTestInbox();

  const passwordHash = await bcrypt.hash(currentPassword, 10);

  const user = await prisma.user.create({
    data: {
      name: "Recovery User",
      email: recoveryEmail,
      passwordHash,
      role: Role.VIEWER,
      active: true,
      mustChangePassword: false,
      passwordChangedAt: new Date(),
    },
  });

  t.after(async () => {
    mailService.clearTestInbox();

    await prisma.auditLog.deleteMany({
      where: {
        userId: user.id,
      },
    });

    await prisma.passwordResetToken.deleteMany({
      where: {
        userId: user.id,
      },
    });

    await prisma.refreshToken.deleteMany({
      where: {
        userId: user.id,
      },
    });

    await prisma.user.deleteMany({
      where: {
        id: user.id,
      },
    });

    await prisma.$disconnect();
  });

  const requestResetResponse = await request(app)
    .post("/auth/request-password-reset")
    .send({
      email: recoveryEmail,
    });

  assert.equal(requestResetResponse.status, 200);
  assert.match(requestResetResponse.body.message, /enviaremos as instruções/i);

  const inbox = mailService.getTestInbox();
  assert.equal(inbox.length, 1);
  assert.equal(inbox[0]?.to, recoveryEmail);

  const resetLinkMatch = inbox[0]?.text.match(/token=([A-Fa-f0-9]+)/);
  assert.ok(resetLinkMatch?.[1]);

  const resetPasswordResponse = await request(app)
    .post("/auth/reset-password")
    .send({
      token: resetLinkMatch[1],
      newPassword: nextPassword,
    });

  assert.equal(resetPasswordResponse.status, 200);
  assert.equal(resetPasswordResponse.body.message, "Senha redefinida com sucesso.");

  const reusedTokenResponse = await request(app)
    .post("/auth/reset-password")
    .send({
      token: resetLinkMatch[1],
      newPassword: "Outra@123",
    });

  assert.equal(reusedTokenResponse.status, 401);

  const oldLoginResponse = await request(app).post("/auth/login").send({
    email: recoveryEmail,
    password: currentPassword,
  });

  assert.equal(oldLoginResponse.status, 401);

  const newLoginResponse = await request(app).post("/auth/login").send({
    email: recoveryEmail,
    password: nextPassword,
  });

  assert.equal(newLoginResponse.status, 200);
  assert.equal(typeof newLoginResponse.body.accessToken, "string");
});

test("password recovery returns a manual reset link in homologation when SMTP is unavailable", async (t) => {
  const fallbackEmail = `fallback.${Date.now()}@contracts.local`;
  const passwordHash = await bcrypt.hash(currentPassword, 10);
  const previousNodeEnv = process.env.NODE_ENV;
  const previousSmtpHost = process.env.SMTP_HOST;
  const previousSmtpPort = process.env.SMTP_PORT;
  const previousFrontendBaseUrl = process.env.FRONTEND_BASE_URL;

  const user = await prisma.user.create({
    data: {
      name: "Fallback Recovery User",
      email: fallbackEmail,
      passwordHash,
      role: Role.VIEWER,
      active: true,
      mustChangePassword: false,
      passwordChangedAt: new Date(),
    },
  });

  process.env.NODE_ENV = "development";
  delete process.env.SMTP_HOST;
  delete process.env.SMTP_PORT;
  process.env.FRONTEND_BASE_URL = "http://homolog.local:5173";

  t.after(async () => {
    process.env.NODE_ENV = previousNodeEnv;

    if (previousSmtpHost === undefined) {
      delete process.env.SMTP_HOST;
    } else {
      process.env.SMTP_HOST = previousSmtpHost;
    }

    if (previousSmtpPort === undefined) {
      delete process.env.SMTP_PORT;
    } else {
      process.env.SMTP_PORT = previousSmtpPort;
    }

    if (previousFrontendBaseUrl === undefined) {
      delete process.env.FRONTEND_BASE_URL;
    } else {
      process.env.FRONTEND_BASE_URL = previousFrontendBaseUrl;
    }

    await prisma.auditLog.deleteMany({
      where: {
        userId: user.id,
      },
    });

    await prisma.passwordResetToken.deleteMany({
      where: {
        userId: user.id,
      },
    });

    await prisma.refreshToken.deleteMany({
      where: {
        userId: user.id,
      },
    });

    await prisma.user.deleteMany({
      where: {
        id: user.id,
      },
    });
  });

  const response = await request(app)
    .post("/auth/request-password-reset")
    .send({
      email: fallbackEmail,
    });

  assert.equal(response.status, 200);
  assert.match(response.body.message, /homologação/i);
  assert.match(
    response.body.resetUrl,
    /^http:\/\/homolog\.local:5173\/reset-password\?token=/i,
  );
});
