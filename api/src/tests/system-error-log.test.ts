import test from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcrypt";
import request from "supertest";
import { Role } from "../generated/prisma/enums.js";
import { prisma } from "../config/prisma.js";
import { app } from "../app.js";
import { captureSystemError } from "../utils/captureSystemError.js";
import {
  ErrorSeverity,
  ErrorStatus,
  SystemLayer,
  SystemModule,
  systemErrorLogService,
} from "../modules/SystemErrorLog/systemErrorLogService.js";

const adminPassword = "Admin@123";

test("captureSystemError persists sanitized technical logs", async (t) => {
  const actorEmail = `system-log.actor.${Date.now()}@contracts.local`;
  const passwordHash = await bcrypt.hash(adminPassword, 10);

  const actor = await prisma.user.create({
    data: {
      name: "System Error Actor",
      email: actorEmail,
      passwordHash,
      role: Role.ADMIN,
      active: true,
      mustChangePassword: false,
      passwordChangedAt: new Date(),
    },
  });

  t.after(async () => {
    await prisma.systemErrorLog.deleteMany({
      where: {
        userId: actor.id,
      },
    });

    await prisma.auditLog.deleteMany({
      where: {
        userId: actor.id,
      },
    });

    await prisma.refreshToken.deleteMany({
      where: {
        userId: actor.id,
      },
    });

    await prisma.user.deleteMany({
      where: {
        id: actor.id,
      },
    });
  });

  await captureSystemError(new Error("SMTP relay timeout"), {
    module: SystemModule.EMAIL,
    layer: SystemLayer.INTEGRATION,
    severity: ErrorSeverity.HIGH,
    userId: actor.id,
    referenceType: "email delivery",
    referenceId: actor.email,
    serviceName: "mailService.sendMail",
    details: {
      smtpUser: "mailer@example.com",
      smtpPassword: "super-secret",
      nested: {
        authorization: "Bearer secret-token",
      },
    },
  });

  const savedLog = await prisma.systemErrorLog.findFirstOrThrow({
    where: {
      userId: actor.id,
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  assert.equal(savedLog.module, SystemModule.EMAIL);
  assert.equal(savedLog.layer, SystemLayer.INTEGRATION);
  assert.equal(savedLog.status, ErrorStatus.OPEN);
  assert.equal(savedLog.referenceType, "EMAIL_DELIVERY");
  assert.equal(savedLog.referenceId, actor.email);
  assert.equal(savedLog.serviceName, "mailService.sendMail");
  assert.equal(typeof savedLog.fingerprint, "string");
  assert.ok(savedLog.fingerprint);

  const details = savedLog.detailsJson as Record<string, unknown> | null;
  assert.ok(details);
  assert.equal(details?.smtpPassword, "[redacted]");

  const nested = details?.nested as Record<string, unknown> | undefined;
  assert.equal(nested?.authorization, "[redacted]");
});

test("admins can list, inspect and resolve system error logs", async (t) => {
  const actorEmail = `system-log.admin.${Date.now()}@contracts.local`;
  const targetUserEmail = `system-log.user.${Date.now()}@contracts.local`;
  const passwordHash = await bcrypt.hash(adminPassword, 10);

  const admin = await prisma.user.create({
    data: {
      name: "System Error Admin",
      email: actorEmail,
      passwordHash,
      role: Role.ADMIN,
      active: true,
      mustChangePassword: false,
      passwordChangedAt: new Date(),
    },
  });

  const targetUser = await prisma.user.create({
    data: {
      name: "System Error Target",
      email: targetUserEmail,
      passwordHash,
      role: Role.VIEWER,
      active: true,
      mustChangePassword: false,
      passwordChangedAt: new Date(),
    },
  });

  const authResponse = await request(app).post("/auth/login").send({
    email: actorEmail,
    password: adminPassword,
  });

  assert.equal(authResponse.status, 200);
  const token = authResponse.body.accessToken as string;

  const emailLog = await systemErrorLogService.create({
    module: SystemModule.EMAIL,
    layer: SystemLayer.INTEGRATION,
    severity: ErrorSeverity.HIGH,
    message: "Falha ao enviar e-mail transacional.",
    errorCode: "MAIL_DELIVERY_FAILED",
    errorName: "ServiceError",
    stackTrace: "stack-line-1",
    detailsJson: {
      operation: "sendInitialAccessEmail",
    },
    environment: "test",
    route: "/users",
    httpMethod: "POST",
    requestId: "req-system-log-1",
    serviceName: "mailService.sendInitialAccessEmail",
    hostName: "test-host",
    userId: admin.id,
    referenceType: "USER",
    referenceId: targetUser.id,
  });

  const documentLog = await systemErrorLogService.create({
    module: SystemModule.DOCUMENT,
    layer: SystemLayer.INTEGRATION,
    severity: ErrorSeverity.CRITICAL,
    message: "Falha ao recuperar arquivo armazenado.",
    environment: "test",
    route: "/contracts/1/documents/1/download",
    httpMethod: "GET",
    serviceName: "minioStorageProvider.getObjectStream",
    userId: targetUser.id,
    referenceType: "DOCUMENT",
    referenceId: "doc-1",
  });

  t.after(async () => {
    await prisma.systemErrorLog.deleteMany({
      where: {
        id: {
          in: [emailLog.id, documentLog.id],
        },
      },
    });

    await prisma.auditLog.deleteMany({
      where: {
        userId: {
          in: [admin.id, targetUser.id],
        },
      },
    });

    await prisma.refreshToken.deleteMany({
      where: {
        userId: {
          in: [admin.id, targetUser.id],
        },
      },
    });

    await prisma.user.deleteMany({
      where: {
        id: {
          in: [admin.id, targetUser.id],
        },
      },
    });
  });

  const listResponse = await request(app)
    .get("/system-error-logs")
    .query({
      module: SystemModule.EMAIL,
      userId: admin.id,
    })
    .set("Authorization", `Bearer ${token}`);

  assert.equal(listResponse.status, 200);
  assert.equal(listResponse.body.total, 1);
  assert.equal(listResponse.body.items[0]?.id, emailLog.id);
  assert.equal(listResponse.body.items[0]?.module, SystemModule.EMAIL);
  assert.equal("stackTrace" in listResponse.body.items[0], false);
  assert.equal("detailsJson" in listResponse.body.items[0], false);

  const detailResponse = await request(app)
    .get(`/system-error-logs/${emailLog.id}`)
    .set("Authorization", `Bearer ${token}`);

  assert.equal(detailResponse.status, 200);
  assert.equal(detailResponse.body.id, emailLog.id);
  assert.equal(detailResponse.body.stackTrace, "stack-line-1");
  assert.equal(
    detailResponse.body.detailsJson.operation,
    "sendInitialAccessEmail",
  );

  const resolveResponse = await request(app)
    .patch(`/system-error-logs/${emailLog.id}/status`)
    .set("Authorization", `Bearer ${token}`)
    .send({
      status: ErrorStatus.RESOLVED,
      resolutionNotes: "Investigado e corrigido durante a homologacao.",
    });

  assert.equal(resolveResponse.status, 200);
  assert.equal(resolveResponse.body.status, ErrorStatus.RESOLVED);
  assert.equal(resolveResponse.body.resolvedByUserId, admin.id);
  assert.equal(
    resolveResponse.body.resolutionNotes,
    "Investigado e corrigido durante a homologacao.",
  );
  assert.ok(resolveResponse.body.resolvedAt);
});
