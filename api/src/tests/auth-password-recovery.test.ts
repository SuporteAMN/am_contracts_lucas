import test from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcrypt";
import request from "supertest";
import { Role } from "../generated/prisma/enums.js";
import { prisma } from "../config/prisma.js";
import { app } from "../app.js";
import { userService } from "../modules/User/userService.js";
import { mailService } from "../utils/mailService.js";
import { ServiceError } from "../utils/serviceError.js";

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
  assert.match(requestResetResponse.body.message, /enviaremos as instrucoes|enviaremos as instru/i);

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

test("password recovery keeps the public response safe when SMTP is unavailable", async (t) => {
  const fallbackEmail = `fallback.${Date.now()}@contracts.local`;
  const passwordHash = await bcrypt.hash(currentPassword, 10);
  const previousNodeEnv = process.env.NODE_ENV;
  const previousSmtpHost = process.env.SMTP_HOST;
  const previousSmtpPort = process.env.SMTP_PORT;
  const previousMailFrom = process.env.MAIL_FROM;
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
  delete process.env.MAIL_FROM;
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

    if (previousMailFrom === undefined) {
      delete process.env.MAIL_FROM;
    } else {
      process.env.MAIL_FROM = previousMailFrom;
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
  assert.match(response.body.message, /contate um administrador/i);
  assert.equal("resetUrl" in response.body, false);
});

test("password recovery returns 503 when mail configuration is incomplete", async (t) => {
  const invalidEmail = `invalid-mail.${Date.now()}@contracts.local`;
  const passwordHash = await bcrypt.hash(currentPassword, 10);
  const previousNodeEnv = process.env.NODE_ENV;
  const previousSmtpHost = process.env.SMTP_HOST;
  const previousSmtpPort = process.env.SMTP_PORT;
  const previousSmtpUser = process.env.SMTP_USER;
  const previousSmtpPassword = process.env.SMTP_PASSWORD;
  const previousMailFrom = process.env.MAIL_FROM;
  const previousFrontendBaseUrl = process.env.FRONTEND_BASE_URL;

  const user = await prisma.user.create({
    data: {
      name: "Invalid Mail Recovery User",
      email: invalidEmail,
      passwordHash,
      role: Role.VIEWER,
      active: true,
      mustChangePassword: false,
      passwordChangedAt: new Date(),
    },
  });

  process.env.NODE_ENV = "development";
  process.env.SMTP_HOST = "smtp.example.com";
  process.env.SMTP_PORT = "587";
  process.env.SMTP_USER = "mailer";
  delete process.env.SMTP_PASSWORD;
  process.env.MAIL_FROM = "no-reply@example.com";
  process.env.FRONTEND_BASE_URL = "http://frontend.local";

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

    if (previousSmtpUser === undefined) {
      delete process.env.SMTP_USER;
    } else {
      process.env.SMTP_USER = previousSmtpUser;
    }

    if (previousSmtpPassword === undefined) {
      delete process.env.SMTP_PASSWORD;
    } else {
      process.env.SMTP_PASSWORD = previousSmtpPassword;
    }

    if (previousMailFrom === undefined) {
      delete process.env.MAIL_FROM;
    } else {
      process.env.MAIL_FROM = previousMailFrom;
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
      email: invalidEmail,
    });

  assert.equal(response.status, 503);
  assert.match(response.body.message, /SMTP_USER e SMTP_PASSWORD/i);
});

test("password recovery returns 503 when FRONTEND_BASE_URL is missing", async (t) => {
  const invalidEmail = `invalid-base-url.${Date.now()}@contracts.local`;
  const passwordHash = await bcrypt.hash(currentPassword, 10);
  const previousNodeEnv = process.env.NODE_ENV;
  const previousSmtpHost = process.env.SMTP_HOST;
  const previousSmtpPort = process.env.SMTP_PORT;
  const previousMailFrom = process.env.MAIL_FROM;
  const previousFrontendBaseUrl = process.env.FRONTEND_BASE_URL;

  const user = await prisma.user.create({
    data: {
      name: "Missing Frontend URL User",
      email: invalidEmail,
      passwordHash,
      role: Role.VIEWER,
      active: true,
      mustChangePassword: false,
      passwordChangedAt: new Date(),
    },
  });

  process.env.NODE_ENV = "development";
  process.env.SMTP_HOST = "smtp.example.com";
  process.env.SMTP_PORT = "587";
  process.env.MAIL_FROM = "no-reply@example.com";
  delete process.env.FRONTEND_BASE_URL;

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

    if (previousMailFrom === undefined) {
      delete process.env.MAIL_FROM;
    } else {
      process.env.MAIL_FROM = previousMailFrom;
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
      email: invalidEmail,
    });

  assert.equal(response.status, 503);
  assert.match(response.body.message, /FRONTEND_BASE_URL ausente/i);
});

test("user creation falls back to manual credential delivery when SMTP is unavailable", async (t) => {
  const actorEmail = `admin.${Date.now()}@contracts.local`;
  const newUserEmail = `new-user.${Date.now()}@contracts.local`;
  const actorPasswordHash = await bcrypt.hash(currentPassword, 10);
  const previousNodeEnv = process.env.NODE_ENV;
  const previousSmtpHost = process.env.SMTP_HOST;
  const previousSmtpPort = process.env.SMTP_PORT;
  const previousFrontendBaseUrl = process.env.FRONTEND_BASE_URL;

  const actor = await prisma.user.create({
    data: {
      name: "Admin Actor",
      email: actorEmail,
      passwordHash: actorPasswordHash,
      role: Role.ADMIN,
      active: true,
      mustChangePassword: false,
      passwordChangedAt: new Date(),
    },
  });

  process.env.NODE_ENV = "development";
  delete process.env.SMTP_HOST;
  delete process.env.SMTP_PORT;
  process.env.FRONTEND_BASE_URL = "http://homolog.local:5173";

  let createdUserId: string | null = null;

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

    if (createdUserId) {
      await prisma.auditLog.deleteMany({
        where: {
          OR: [{ userId: createdUserId }, { entityId: createdUserId }],
        },
      });

      await prisma.passwordResetToken.deleteMany({
        where: {
          userId: createdUserId,
        },
      });

      await prisma.refreshToken.deleteMany({
        where: {
          userId: createdUserId,
        },
      });

      await prisma.user.deleteMany({
        where: {
          id: createdUserId,
        },
      });
    }

    await prisma.auditLog.deleteMany({
      where: {
        OR: [{ userId: actor.id }, { entityId: actor.id }],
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

  const result = await userService.create(
    {
      name: "New User",
      email: newUserEmail,
      role: Role.VIEWER,
    },
    actor.id,
  );

  createdUserId = result.user.id;

  assert.equal(result.deliveryMode, "manual");
  assert.match(result.deliveryMessage, /canal seguro/i);
  assert.equal(typeof result.temporaryPassword, "string");
  assert.match(result.loginUrl ?? "", /^http:\/\/homolog\.local:5173\/login$/i);
});

test("user creation falls back to manual delivery when e-mail delivery fails", async (t) => {
  const actorEmail = `admin.rollback.${Date.now()}@contracts.local`;
  const targetEmail = `rollback-user.${Date.now()}@contracts.local`;
  const actorPasswordHash = await bcrypt.hash(currentPassword, 10);
  const originalSendInitialAccessEmail = mailService.sendInitialAccessEmail;

  const actor = await prisma.user.create({
    data: {
      name: "Rollback Admin",
      email: actorEmail,
      passwordHash: actorPasswordHash,
      role: Role.ADMIN,
      active: true,
      mustChangePassword: false,
      passwordChangedAt: new Date(),
    },
  });

  mailService.sendInitialAccessEmail = async () => {
    throw new ServiceError("Falha ao enviar e-mail.", {
      statusCode: 502,
      code: "MAIL_DELIVERY_FAILED",
    });
  };

  t.after(async () => {
    mailService.sendInitialAccessEmail = originalSendInitialAccessEmail;

    await prisma.auditLog.deleteMany({
      where: {
        OR: [{ userId: actor.id }, { entityId: actor.id }],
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

  const result = await userService.create(
    {
      name: "Rollback User",
      email: targetEmail,
      role: Role.VIEWER,
    },
    actor.id,
  );

  assert.equal(result.deliveryMode, "manual");
  assert.equal(result.user.email, targetEmail);
  assert.equal(typeof result.temporaryPassword, "string");
  assert.match(result.deliveryMessage, /Nao foi possivel enviar o e-mail/i);

  const persistedUser = await prisma.user.findUnique({
    where: {
      email: targetEmail,
    },
  });

  assert.equal(persistedUser?.email, targetEmail);
});
