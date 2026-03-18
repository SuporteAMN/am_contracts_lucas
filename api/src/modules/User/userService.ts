import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import {
  AuditAction,
  AuditEntityType,
  Role,
} from "../../generated/prisma/enums.js";
import { userRepository } from "./userRepository.js";
import {
  generateTemporaryPassword,
  isPasswordExpired,
  validatePasswordComplexity,
} from "../../utils/passwordPolicy.js";
import { auditLogRepository } from "../AuditLog/auditLogRepository.js";

const SALT_ROUNDS = 10;
type JwtExpiresIn = Exclude<jwt.SignOptions["expiresIn"], undefined>;

const ACCESS_TOKEN_EXPIRES_IN = (
  process.env.ACCESS_TOKEN_EXPIRES_IN ?? "1h"
) as JwtExpiresIn;
const REFRESH_TOKEN_TTL_DAYS = Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? "30");

type CreateUserInput = {
  name: string;
  email: string;
  role?: Role;
};

type UpdateUserInput = {
  name?: string;
  email?: string;
  role?: Role;
  active?: boolean;
  mustChangePassword?: boolean;
};

function hashRefreshToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function createAccessToken(user: {
  id: string;
  email: string;
  role: Role;
  passwordChangedAt: Date;
}) {
  const signOptions: jwt.SignOptions = {};
  signOptions.expiresIn = ACCESS_TOKEN_EXPIRES_IN;

  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
      pwd: user.passwordChangedAt.getTime(),
    },
    process.env.JWT_SECRET as string,
    signOptions,
  );
}

function buildSessionPayload(user: {
  id: string;
  email: string;
  role: Role;
  mustChangePassword: boolean;
  passwordChangedAt: Date;
}) {
  // The API returns session state flags together with the access token so the
  // client can react before the user hits a protected business route.
  const token = createAccessToken(user);

  return {
    token,
    accessToken: token,
    mustChangePassword: user.mustChangePassword,
    passwordExpired: isPasswordExpired(user.passwordChangedAt),
  };
}

async function issueRefreshToken(userId: string) {
  const refreshToken = crypto.randomBytes(48).toString("hex");
  const tokenHash = hashRefreshToken(refreshToken);
  const expiresAt = new Date(
    Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
  );

  await userRepository.createRefreshToken({
    userId,
    tokenHash,
    expiresAt,
  });

  return refreshToken;
}

async function updatePasswordRecord(id: string, newPassword: string) {
  const user = await userRepository.findByIdWithPassword(id);

  if (!user) {
    throw new Error("User not found");
  }

  validatePasswordComplexity(newPassword);

  const matchesCurrentPassword = await bcrypt.compare(
    newPassword,
    user.passwordHash,
  );

  if (matchesCurrentPassword) {
    throw new Error("New password must be different from the current password");
  }

  if (user.previousPasswordHash) {
    const matchesPreviousPassword = await bcrypt.compare(
      newPassword,
      user.previousPasswordHash,
    );

    if (matchesPreviousPassword) {
      throw new Error(
        "New password must be different from the immediately previous password",
      );
    }
  }

  const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  const updatedUser = await userRepository.updatePassword(id, {
    passwordHash,
    previousPasswordHash: user.passwordHash,
    passwordChangedAt: new Date(),
    mustChangePassword: false,
  });

  // Any password change invalidates outstanding refresh tokens for that user.
  await userRepository.revokeAllRefreshTokensByUserId(id);

  return updatedUser;
}

export const userService = {
  async create(data: CreateUserInput, actorUserId: string) {
    const existingUser = await userRepository.findByEmailWithPassword(data.email);

    if (existingUser) {
      throw new Error("User already exists");
    }

    const temporaryPassword = generateTemporaryPassword();
    validatePasswordComplexity(temporaryPassword);

    const passwordHash = await bcrypt.hash(temporaryPassword, SALT_ROUNDS);

    const user = await userRepository.create({
      name: data.name,
      email: data.email,
      passwordHash,
      role: data.role ?? Role.VIEWER,
    });

    await auditLogRepository.create({
      entityType: AuditEntityType.USER,
      entityId: user.id,
      action: AuditAction.CREATE,
      userId: actorUserId,
      description: "User created with temporary password",
      changes: {
        name: user.name,
        email: user.email,
        role: user.role,
        active: user.active,
        mustChangePassword: user.mustChangePassword,
      },
    });

    return {
      user,
      temporaryPassword,
    };
  },

  async update(id: string, data: UpdateUserInput, actorUserId: string) {
    const existingUser = await userRepository.findById(id);

    if (!existingUser) {
      throw new Error("User not found");
    }

    const nextRole = data.role ?? existingUser.role;
    const nextActive = data.active ?? existingUser.active;

    if (
      existingUser.role === Role.ADMIN &&
      existingUser.active &&
      (nextRole !== Role.ADMIN || nextActive === false)
    ) {
      // The system should never allow the last active admin to be removed
      // or downgraded through the API.
      const activeAdminCount = await userRepository.countActiveAdmins();

      if (activeAdminCount <= 1) {
        throw new Error("At least one active admin must remain");
      }
    }

    if (data.email) {
      const userWithSameEmail = await userRepository.findByEmailWithPassword(
        data.email,
      );

      if (userWithSameEmail && userWithSameEmail.id !== id) {
        throw new Error("Email already in use");
      }
    }

    const updatedUser = await userRepository.update(id, data);

    await auditLogRepository.create({
      entityType: AuditEntityType.USER,
      entityId: updatedUser.id,
      action: AuditAction.UPDATE,
      userId: actorUserId,
      description: "User updated",
      changes: {
        previous: existingUser,
        current: updatedUser,
      },
    });

    return updatedUser;
  },

  async delete(id: string, actorUserId: string) {
    const existingUser = await userRepository.findById(id);

    if (!existingUser) {
      throw new Error("User not found");
    }

    if (id === actorUserId) {
      throw new Error("You cannot delete your own user");
    }

    if (existingUser.role === Role.ADMIN && existingUser.active) {
      const activeAdminCount = await userRepository.countActiveAdmins();

      if (activeAdminCount <= 1) {
        throw new Error("At least one active admin must remain");
      }
    }

    await userRepository.revokeAllRefreshTokensByUserId(id);
    const deletedUser = await userRepository.update(id, {
      active: false,
      mustChangePassword: true,
    });

    await auditLogRepository.create({
      entityType: AuditEntityType.USER,
      entityId: deletedUser.id,
      action: AuditAction.DELETE,
      userId: actorUserId,
      description: "User deactivated logically",
      changes: {
        previous: existingUser,
        current: deletedUser,
      },
    });

    return deletedUser;
  },

  async changeOwnPassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ) {
    const user = await userRepository.findByIdWithPassword(userId);

    if (!user) {
      throw new Error("User not found");
    }

    const currentPasswordMatches = await bcrypt.compare(
      currentPassword,
      user.passwordHash,
    );

    if (!currentPasswordMatches) {
      throw new Error("Current password is invalid");
    }

    const updatedUser = await updatePasswordRecord(user.id, newPassword);
    const refreshToken = await issueRefreshToken(user.id);

    await auditLogRepository.create({
      entityType: AuditEntityType.USER,
      entityId: updatedUser.id,
      action: AuditAction.UPDATE,
      userId: user.id,
      description: "User changed own password",
    });

    return {
      ...buildSessionPayload(updatedUser),
      refreshToken,
    };
  },

  async changePasswordByAdmin(
    id: string,
    newPassword: string,
    actorUserId: string,
  ) {
    const updatedUser = await updatePasswordRecord(id, newPassword);
    // After an admin reset, the target user must choose a private password
    // before regaining access to business routes.
    const resetUser = await userRepository.update(id, {
      mustChangePassword: true,
    });

    await auditLogRepository.create({
      entityType: AuditEntityType.USER,
      entityId: resetUser.id,
      action: AuditAction.UPDATE,
      userId: actorUserId,
      description: "Admin reset user password",
    });

    return resetUser;
  },

  async login(email: string, password: string) {
    const user = await userRepository.findByEmailWithPassword(email);

    if (!user) {
      throw new Error("Invalid credentials");
    }

    const passwordMatch = await bcrypt.compare(password, user.passwordHash);

    if (!passwordMatch || !user.active) {
      throw new Error("Invalid credentials");
    }

    const session = buildSessionPayload(user);
    const refreshToken = await issueRefreshToken(user.id);

    await auditLogRepository.create({
      entityType: AuditEntityType.USER,
      entityId: user.id,
      action: AuditAction.LOGIN,
      userId: user.id,
      description: "User login successful",
    });

    return {
      ...session,
      refreshToken,
    };
  },

  async refreshSession(refreshToken: string) {
    const tokenHash = hashRefreshToken(refreshToken);
    const storedToken = await userRepository.findRefreshTokenByHash(tokenHash);

    if (!storedToken) {
      throw new Error("Invalid refresh token");
    }

    if (storedToken.revokedAt) {
      throw new Error("Invalid refresh token");
    }

    if (storedToken.expiresAt < new Date()) {
      throw new Error("Refresh token expired");
    }

    if (!storedToken.user.active) {
      throw new Error("User is inactive");
    }

    await userRepository.revokeRefreshToken(storedToken.id);

    // Refresh token rotation reduces replay risk if an old token leaks.
    const session = buildSessionPayload({
      id: storedToken.user.id,
      email: storedToken.user.email,
      role: storedToken.user.role,
      mustChangePassword: storedToken.user.mustChangePassword,
      passwordChangedAt: storedToken.user.passwordChangedAt,
    });
    const nextRefreshToken = await issueRefreshToken(storedToken.user.id);

    await auditLogRepository.create({
      entityType: AuditEntityType.USER,
      entityId: storedToken.user.id,
      action: AuditAction.LOGIN,
      userId: storedToken.user.id,
      description: "Session refreshed",
    });

    return {
      ...session,
      refreshToken: nextRefreshToken,
    };
  },

  async logout(refreshToken: string) {
    const tokenHash = hashRefreshToken(refreshToken);
    const storedToken = await userRepository.findRefreshTokenByHash(tokenHash);

    if (!storedToken) {
      throw new Error("Invalid refresh token");
    }

    if (storedToken.revokedAt) {
      throw new Error("Invalid refresh token");
    }

    await userRepository.revokeRefreshToken(storedToken.id);

    await auditLogRepository.create({
      entityType: AuditEntityType.USER,
      entityId: storedToken.user.id,
      action: AuditAction.UPDATE,
      userId: storedToken.user.id,
      description: "User logout",
    });

    return {
      message: "Logged out successfully",
    };
  },

  async list() {
    return userRepository.findAll();
  },
};
