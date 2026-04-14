import test from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcrypt";
import request from "supertest";
import { Role } from "../generated/prisma/enums.js";
import { prisma } from "../config/prisma.js";
import { app } from "../app.js";
import { mailService } from "../utils/mailService.js";
import { ServiceError } from "../utils/serviceError.js";

const adminEmail = "admin@contracts.local";
const adminSeedPassword = "Admin@123456";
const adminChangedPassword = "AdminNova@123";

async function ensureAdmin() {
  const passwordHash = await bcrypt.hash(adminSeedPassword, 10);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      name: "Administrador",
      role: Role.ADMIN,
      active: true,
      passwordHash,
      mustChangePassword: true,
      passwordChangedAt: new Date(),
      previousPasswordHash: null,
    },
    create: {
      name: "Administrador",
      email: adminEmail,
      passwordHash,
      role: Role.ADMIN,
      active: true,
      mustChangePassword: true,
    },
  });
}

test("auth and password policy flow", async (t) => {
  mailService.clearTestInbox();
  await ensureAdmin();

  const createdUserEmails: string[] = [];
  const createdUserIds: string[] = [];

  t.after(async () => {
    if (createdUserIds.length > 0) {
      await prisma.auditLog.deleteMany({
        where: {
          userId: {
            in: createdUserIds,
          },
        },
      });
    }

    if (createdUserEmails.length > 0) {
      await prisma.user.deleteMany({
        where: {
          email: {
            in: createdUserEmails,
          },
        },
      });
    }

    await prisma.refreshToken.deleteMany({
      where: {
        user: {
          email: adminEmail,
        },
      },
    });

    await ensureAdmin();
    await prisma.$disconnect();
  });

  const adminLoginResponse = await request(app).post("/auth/login").send({
    email: adminEmail,
    password: adminSeedPassword,
  });

  assert.equal(adminLoginResponse.status, 200);
  assert.equal(adminLoginResponse.body.mustChangePassword, true);
  assert.ok(adminLoginResponse.headers["set-cookie"]);

  const adminSeedAccessToken = adminLoginResponse.body.accessToken as string;

  const adminBlockedResponse = await request(app)
    .get("/users")
    .set("Authorization", `Bearer ${adminSeedAccessToken}`);

  assert.equal(adminBlockedResponse.status, 403);
  assert.equal(adminBlockedResponse.body.message, "Password change required");

  const adminChangePasswordResponse = await request(app)
    .post("/auth/change-password")
    .set("Authorization", `Bearer ${adminSeedAccessToken}`)
    .send({
      currentPassword: adminSeedPassword,
      newPassword: adminChangedPassword,
    });

  assert.equal(adminChangePasswordResponse.status, 200);
  assert.equal(adminChangePasswordResponse.body.mustChangePassword, false);
  assert.equal(adminChangePasswordResponse.body.passwordExpired, false);

  const staleAdminTokenResponse = await request(app)
    .get("/users")
    .set("Authorization", `Bearer ${adminSeedAccessToken}`);

  assert.equal(staleAdminTokenResponse.status, 401);
  assert.equal(staleAdminTokenResponse.body.message, "Invalid token");

  const adminAccessToken = adminChangePasswordResponse.body.accessToken as string;
  const admin = await prisma.user.findUnique({
    where: {
      email: adminEmail,
    },
  });

  assert.ok(admin);

  const userEmail = `viewer.password.${Date.now()}@contracts.local`;
  createdUserEmails.push(userEmail);

  const createUserResponse = await request(app)
    .post("/users")
    .set("Authorization", `Bearer ${adminAccessToken}`)
    .send({
      name: "Viewer Password Test",
      email: userEmail,
      role: "VIEWER",
    });

  assert.equal(createUserResponse.status, 201);
  assert.equal(createUserResponse.body.user.mustChangePassword, true);
  assert.equal(createUserResponse.body.deliveryMode, "email");

  const createdUserId = createUserResponse.body.user.id as string;
  createdUserIds.push(createdUserId);

  const inbox = mailService.getTestInbox();
  const createdUserMail = inbox.find((item) => item.to === userEmail);
  assert.ok(createdUserMail);

  const temporaryPasswordMatch = createdUserMail.text.match(/Senha temporaria:\s*(.+)/i);
  assert.ok(temporaryPasswordMatch?.[1]);

  const temporaryPassword = temporaryPasswordMatch[1].trim();

  assert.match(temporaryPassword, /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/);

  const createdUserLoginResponse = await request(app).post("/auth/login").send({
    email: userEmail,
    password: temporaryPassword,
  });

  assert.equal(createdUserLoginResponse.status, 200);
  assert.equal(createdUserLoginResponse.body.mustChangePassword, true);

  const reissueAccessResponse = await request(app)
    .post(`/users/${createdUserId}/reissue-access`)
    .set("Authorization", `Bearer ${adminAccessToken}`)
    .send({});

  assert.equal(reissueAccessResponse.status, 200);
  assert.equal(reissueAccessResponse.body.deliveryMode, "email");

  const inboxAfterReissue = mailService.getTestInbox();
  const reissuedMail = [...inboxAfterReissue]
    .reverse()
    .find((item) => item.to === userEmail);
  assert.ok(reissuedMail);

  const reissuedPasswordMatch = reissuedMail.text.match(/Senha temporaria:\s*(.+)/i);
  assert.ok(reissuedPasswordMatch?.[1]);
  const reissuedPassword = reissuedPasswordMatch[1].trim();
  assert.notEqual(reissuedPassword, temporaryPassword);

  const oldTemporaryPasswordLoginResponse = await request(app)
    .post("/auth/login")
    .send({
      email: userEmail,
      password: temporaryPassword,
    });

  assert.equal(oldTemporaryPasswordLoginResponse.status, 401);

  const reissuedPasswordLoginResponse = await request(app)
    .post("/auth/login")
    .send({
      email: userEmail,
      password: reissuedPassword,
    });

  assert.equal(reissuedPasswordLoginResponse.status, 200);
  assert.equal(reissuedPasswordLoginResponse.body.mustChangePassword, true);

  const createdUserSeedToken =
    reissuedPasswordLoginResponse.body.accessToken as string;

  const createdUserBlockedResponse = await request(app)
    .get("/partners")
    .set("Authorization", `Bearer ${createdUserSeedToken}`);

  assert.equal(createdUserBlockedResponse.status, 403);
  assert.equal(createdUserBlockedResponse.body.message, "Password change required");

  const createdUserChangePasswordResponse = await request(app)
    .post("/auth/change-password")
    .set("Authorization", `Bearer ${createdUserSeedToken}`)
    .send({
      currentPassword: reissuedPassword,
      newPassword: "ViewerNova@123",
    });

  assert.equal(createdUserChangePasswordResponse.status, 200);
  assert.equal(createdUserChangePasswordResponse.body.mustChangePassword, false);
  assert.ok(createdUserChangePasswordResponse.headers["set-cookie"]);
  const createdUserRefreshCookie =
    createdUserChangePasswordResponse.headers["set-cookie"][0] as string;

  const createdUserAccessToken =
    createdUserChangePasswordResponse.body.accessToken as string;

  const createdUserPartnersResponse = await request(app)
    .get("/partners")
    .set("Authorization", `Bearer ${createdUserAccessToken}`);

  assert.equal(createdUserPartnersResponse.status, 200);

  const refreshResponse = await request(app)
    .post("/auth/refresh")
    .set("Cookie", createdUserRefreshCookie)
    .send({});

  assert.equal(refreshResponse.status, 200);
  assert.ok(refreshResponse.headers["set-cookie"]);
  const rotatedRefreshCookie = refreshResponse.headers["set-cookie"][0] as string;

  const adminResetPasswordResponse = await request(app)
    .patch(`/users/${createdUserId}/password`)
    .set("Authorization", `Bearer ${adminAccessToken}`)
    .send({
      newPassword: "ResetUser@123",
    });

  assert.equal(adminResetPasswordResponse.status, 200);
  assert.equal(adminResetPasswordResponse.body.id, createdUserId);
  assert.equal(adminResetPasswordResponse.body.mustChangePassword, true);

  const staleUserTokenAfterResetResponse = await request(app)
    .get("/partners")
    .set("Authorization", `Bearer ${createdUserAccessToken}`);

  assert.equal(staleUserTokenAfterResetResponse.status, 401);
  assert.equal(staleUserTokenAfterResetResponse.body.message, "Invalid token");

  const oldRefreshAfterResetResponse = await request(app)
    .post("/auth/refresh")
    .set("Cookie", rotatedRefreshCookie)
    .send({});

  assert.equal(oldRefreshAfterResetResponse.status, 401);
  assert.equal(oldRefreshAfterResetResponse.body.message, "Refresh token invalido.");

  const adminSelfDeleteResponse = await request(app)
    .delete(`/users/${admin.id}`)
    .set("Authorization", `Bearer ${adminAccessToken}`);

  assert.equal(adminSelfDeleteResponse.status, 409);
  assert.equal(
    adminSelfDeleteResponse.body.message,
    "Voce nao pode desativar o proprio usuario.",
  );

  const lastAdminDemotionResponse = await request(app)
    .patch(`/users/${admin.id}`)
    .set("Authorization", `Bearer ${adminAccessToken}`)
    .send({
      role: "VIEWER",
    });

  assert.equal(lastAdminDemotionResponse.status, 409);
  assert.equal(
    lastAdminDemotionResponse.body.message,
    "Ao menos um administrador ativo deve permanecer.",
  );

  const deleteUserResponse = await request(app)
    .delete(`/users/${createdUserId}`)
    .set("Authorization", `Bearer ${adminAccessToken}`);

  assert.equal(deleteUserResponse.status, 204);

  const logicallyDeletedUser = await prisma.user.findUnique({
    where: {
      id: createdUserId,
    },
  });

  assert.ok(logicallyDeletedUser);
  assert.equal(logicallyDeletedUser.active, false);

  const preservedAuditLogs = await prisma.auditLog.count({
    where: {
      userId: createdUserId,
    },
  });

  assert.ok(preservedAuditLogs > 0);
});

test("reissue access falls back to manual delivery when e-mail delivery fails", async (t) => {
  mailService.clearTestInbox();
  await ensureAdmin();

  const originalSendInitialAccessEmail = mailService.sendInitialAccessEmail;
  const createdUserEmails: string[] = [];
  const createdUserIds: string[] = [];

  t.after(async () => {
    mailService.sendInitialAccessEmail = originalSendInitialAccessEmail;

    if (createdUserIds.length > 0) {
      await prisma.auditLog.deleteMany({
        where: {
          OR: [
            {
              userId: {
                in: createdUserIds,
              },
            },
            {
              entityId: {
                in: createdUserIds,
              },
            },
          ],
        },
      });

      await prisma.passwordResetToken.deleteMany({
        where: {
          userId: {
            in: createdUserIds,
          },
        },
      });

      await prisma.refreshToken.deleteMany({
        where: {
          userId: {
            in: createdUserIds,
          },
        },
      });
    }

    if (createdUserEmails.length > 0) {
      await prisma.user.deleteMany({
        where: {
          email: {
            in: createdUserEmails,
          },
        },
      });
    }

    await prisma.refreshToken.deleteMany({
      where: {
        user: {
          email: adminEmail,
        },
      },
    });

    await ensureAdmin();
  });

  const adminLoginResponse = await request(app).post("/auth/login").send({
    email: adminEmail,
    password: adminSeedPassword,
  });
  const adminSeedAccessToken = adminLoginResponse.body.accessToken as string;

  const adminChangePasswordResponse = await request(app)
    .post("/auth/change-password")
    .set("Authorization", `Bearer ${adminSeedAccessToken}`)
    .send({
      currentPassword: adminSeedPassword,
      newPassword: adminChangedPassword,
    });

  const adminAccessToken = adminChangePasswordResponse.body.accessToken as string;

  const userEmail = `viewer.rollback.${Date.now()}@contracts.local`;
  createdUserEmails.push(userEmail);

  const createUserResponse = await request(app)
    .post("/users")
    .set("Authorization", `Bearer ${adminAccessToken}`)
    .send({
      name: "Viewer Rollback Test",
      email: userEmail,
      role: "VIEWER",
    });

  assert.equal(createUserResponse.status, 201);
  const createdUserId = createUserResponse.body.user.id as string;
  createdUserIds.push(createdUserId);

  const inbox = mailService.getTestInbox();
  const initialMail = [...inbox].reverse().find((item) => item.to === userEmail);
  assert.ok(initialMail);
  const temporaryPassword = initialMail.text.match(/Senha temporaria:\s*(.+)/i)?.[1]?.trim();
  assert.ok(temporaryPassword);

  mailService.sendInitialAccessEmail = async () => {
    throw new ServiceError("Falha ao enviar e-mail.", {
      statusCode: 502,
      code: "MAIL_DELIVERY_FAILED",
    });
  };

  const reissueAccessResponse = await request(app)
    .post(`/users/${createdUserId}/reissue-access`)
    .set("Authorization", `Bearer ${adminAccessToken}`)
    .send({});

  assert.equal(reissueAccessResponse.status, 200);
  assert.equal(reissueAccessResponse.body.deliveryMode, "manual");
  assert.match(
    reissueAccessResponse.body.deliveryMessage,
    /Nao foi possivel enviar o e-mail/i,
  );
  assert.equal(
    reissueAccessResponse.body.user.id,
    createdUserId,
  );
  assert.equal(typeof reissueAccessResponse.body.temporaryPassword, "string");
  assert.notEqual(
    reissueAccessResponse.body.temporaryPassword,
    temporaryPassword,
  );
});


