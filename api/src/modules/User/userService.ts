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
import { mailService } from "../../utils/mailService.js";
import { ServiceError } from "../../utils/serviceError.js";

const SALT_ROUNDS = 10;
type JwtExpiresIn = Exclude<jwt.SignOptions["expiresIn"], undefined>;

const ACCESS_TOKEN_EXPIRES_IN = (process.env.ACCESS_TOKEN_EXPIRES_IN ??
  "1h") as JwtExpiresIn;
const REFRESH_TOKEN_TTL_DAYS = Number(
  process.env.REFRESH_TOKEN_TTL_DAYS ?? "30",
);
const PASSWORD_RESET_TTL_MINUTES = Number(
  process.env.PASSWORD_RESET_TTL_MINUTES ?? "30",
);

type CreateUserInput = {
  name: string;
  email: string;
  role?: Role;
};

type CreateUserResult = {
  user: Awaited<ReturnType<typeof userRepository.create>>;
  deliveryMode: "email" | "manual";
  deliveryMessage: string;
  temporaryPassword?: string;
  loginUrl?: string;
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

function hashPasswordResetToken(token: string) {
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

async function issuePasswordResetToken(userId: string) {
  const resetToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashPasswordResetToken(resetToken);
  const expiresAt = new Date(
    Date.now() + PASSWORD_RESET_TTL_MINUTES * 60 * 1000,
  );

  await userRepository.revokeAllPasswordResetTokensByUserId(userId);
  await userRepository.createPasswordResetToken({
    userId,
    tokenHash,
    expiresAt,
  });

  return resetToken;
}

async function updatePasswordRecord(id: string, newPassword: string) {
  const user = await userRepository.findByIdWithPassword(id);

  if (!user) {
    throw new Error("Usuário nao encontrado.");
  }

  validatePasswordComplexity(newPassword);

  const matchesCurrentPassword = await bcrypt.compare(
    newPassword,
    user.passwordHash,
  );

  if (matchesCurrentPassword) {
    throw new Error("A nova senha deve ser diferente da senha atual.");
  }

  if (user.previousPasswordHash) {
    const matchesPreviousPassword = await bcrypt.compare(
      newPassword,
      user.previousPasswordHash,
    );

    if (matchesPreviousPassword) {
      throw new Error(
        "A nova senha deve ser diferente da senha imediatamente anterior.",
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

  await userRepository.revokeAllRefreshTokensByUserId(id);

  return updatedUser;
}

async function deliverInitialAccess(
  user: Awaited<ReturnType<typeof userRepository.create>>,
  temporaryPassword: string,
): Promise<CreateUserResult> {
  const mailConfiguration = mailService.getConfigurationStatus();

  if (mailConfiguration.mode === "smtp" || mailConfiguration.mode === "test") {
    try {
      await mailService.sendInitialAccessEmail(user.email, {
        name: user.name,
        email: user.email,
        temporaryPassword,
      });

      return {
        user,
        deliveryMode: "email",
        deliveryMessage: "Credenciais iniciais enviadas por e-mail.",
      };
    } catch (error) {
      console.warn(
        `Initial access email delivery failed for ${user.email}. Falling back to manual delivery.`,
        error,
      );
    }
  }

  if (mailConfiguration.mode === "invalid") {
    console.warn(
      `Invalid mail configuration for initial access delivery. Falling back to manual delivery: ${mailConfiguration.issues.join("; ")}`,
    );
  }

  const loginUrl = mailService.buildLoginUrlForManualDelivery();
  console.info(
    `Initial access fallback active for ${user.email}${loginUrl ? `: ${loginUrl}` : ""}`,
  );

  return {
    user,
    deliveryMode: "manual",
    deliveryMessage:
      loginUrl
        ? "Nao foi possivel enviar o e-mail. Entregue a senha temporaria por canal seguro neste ambiente."
        : "Nao foi possivel enviar o e-mail. Entregue a senha temporaria por canal seguro neste ambiente. A URL de login nao esta disponivel porque FRONTEND_BASE_URL nao foi configurado.",
    temporaryPassword,
    ...(loginUrl ? { loginUrl } : {}),
  };
}

export const userService = {
  async create(
    data: CreateUserInput,
    actorUserId: string,
  ): Promise<CreateUserResult> {
    const existingUser = await userRepository.findByEmailWithPassword(
      data.email,
    );

    if (existingUser) {
      throw new Error("Já existe um usuário com este e-mail.");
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

    try {
      const deliveryResult = await deliverInitialAccess(user, temporaryPassword);

      await auditLogRepository.create({
        entityType: AuditEntityType.USER,
        entityId: user.id,
        action: AuditAction.CREATE,
        userId: actorUserId,
        description: "Usuário criado com senha temporária",
        changes: {
          name: user.name,
          email: user.email,
          role: user.role,
          active: user.active,
          mustChangePassword: user.mustChangePassword,
          deliveryMode: deliveryResult.deliveryMode,
        },
      });

      await auditLogRepository.create({
        entityType: AuditEntityType.USER,
        entityId: user.id,
        action: AuditAction.UPDATE,
        userId: actorUserId,
        description:
          deliveryResult.deliveryMode === "email"
            ? "Credenciais iniciais enviadas por e-mail"
            : "Credenciais iniciais geradas para entrega manual",
      });

      return deliveryResult;
    } catch (error) {
      await userRepository.delete(user.id);
      throw error;
    }
  },

  async reissueInitialAccess(
    id: string,
    actorUserId: string,
  ): Promise<CreateUserResult> {
    const existingUser = await userRepository.findByIdWithPassword(id);

    if (!existingUser) {
      throw new Error("Usuário não encontrado.");
    }

    if (!existingUser.active) {
      throw new Error("Usuário está inativo.");
    }

    const temporaryPassword = generateTemporaryPassword();
    validatePasswordComplexity(temporaryPassword);

    const passwordHash = await bcrypt.hash(temporaryPassword, SALT_ROUNDS);
    const user = await userRepository.updatePassword(id, {
      passwordHash,
      previousPasswordHash: existingUser.passwordHash,
      passwordChangedAt: new Date(),
      mustChangePassword: true,
    });

    try {
      const deliveryResult = await deliverInitialAccess(user, temporaryPassword);

      await userRepository.revokeAllRefreshTokensByUserId(id);
      await userRepository.revokeAllPasswordResetTokensByUserId(id);

      await auditLogRepository.create({
        entityType: AuditEntityType.USER,
        entityId: user.id,
        action: AuditAction.UPDATE,
        userId: actorUserId,
        description:
          deliveryResult.deliveryMode === "email"
            ? "Credenciais iniciais reemitidas por e-mail"
            : "Credenciais iniciais reemitidas para entrega manual",
      });

      return deliveryResult;
    } catch (error) {
      await userRepository.updatePassword(id, {
        passwordHash: existingUser.passwordHash,
        previousPasswordHash: existingUser.previousPasswordHash,
        passwordChangedAt: existingUser.passwordChangedAt,
        mustChangePassword: existingUser.mustChangePassword,
      });

      throw error;
    }
  },

  async update(id: string, data: UpdateUserInput, actorUserId: string) {
    const existingUser = await userRepository.findById(id);

    if (!existingUser) {
      throw new Error("Usuário não encontrado.");
    }

    const nextRole = data.role ?? existingUser.role;
    const nextActive = data.active ?? existingUser.active;

    if (
      existingUser.role === Role.ADMIN &&
      existingUser.active &&
      (nextRole !== Role.ADMIN || nextActive === false)
    ) {
      const activeAdminCount = await userRepository.countActiveAdmins();

      if (activeAdminCount <= 1) {
        throw new Error("Ao menos um administrador ativo deve permanecer.");
      }
    }

    if (data.email) {
      const userWithSameEmail = await userRepository.findByEmailWithPassword(
        data.email,
      );

      if (userWithSameEmail && userWithSameEmail.id !== id) {
        throw new Error("O e-mail informado já está em uso.");
      }
    }

    const updatedUser = await userRepository.update(id, data);

    await auditLogRepository.create({
      entityType: AuditEntityType.USER,
      entityId: updatedUser.id,
      action: AuditAction.UPDATE,
      userId: actorUserId,
      description: "Usuário atualizado",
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
      throw new Error("Usuário não encontrado.");
    }

    if (id === actorUserId) {
      throw new Error("Você não pode desativar o próprio usuário.");
    }

    if (existingUser.role === Role.ADMIN && existingUser.active) {
      const activeAdminCount = await userRepository.countActiveAdmins();

      if (activeAdminCount <= 1) {
        throw new Error("Ao menos um administrador ativo deve permanecer.");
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
      description: "Usuário desativado logicamente",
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
      throw new Error("Usuário não encontrado.");
    }

    const currentPasswordMatches = await bcrypt.compare(
      currentPassword,
      user.passwordHash,
    );

    if (!currentPasswordMatches) {
      throw new Error("A senha atual está incorreta.");
    }

    const updatedUser = await updatePasswordRecord(user.id, newPassword);
    const refreshToken = await issueRefreshToken(user.id);

    await auditLogRepository.create({
      entityType: AuditEntityType.USER,
      entityId: updatedUser.id,
      action: AuditAction.UPDATE,
      userId: user.id,
      description: "Usuário alterou a própria senha",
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
    await updatePasswordRecord(id, newPassword);
    const resetUser = await userRepository.update(id, {
      mustChangePassword: true,
    });

    await auditLogRepository.create({
      entityType: AuditEntityType.USER,
      entityId: resetUser.id,
      action: AuditAction.UPDATE,
      userId: actorUserId,
      description: "Administrador redefiniu a senha do usuário",
    });

    return resetUser;
  },

  async login(email: string, password: string) {
    const user = await userRepository.findByEmailWithPassword(email);

    if (!user) {
      throw new Error("Credenciais inválidas.");
    }

    const passwordMatch = await bcrypt.compare(password, user.passwordHash);

    if (!passwordMatch || !user.active) {
      throw new Error("Credenciais inválidas.");
    }

    const session = buildSessionPayload(user);
    const refreshToken = await issueRefreshToken(user.id);

    await auditLogRepository.create({
      entityType: AuditEntityType.USER,
      entityId: user.id,
      action: AuditAction.LOGIN,
      userId: user.id,
      description: "Login realizado com sucesso",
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
      throw new Error("Refresh token inválido.");
    }

    if (storedToken.revokedAt) {
      throw new Error("Refresh token inválido.");
    }

    if (storedToken.expiresAt < new Date()) {
      throw new Error("Refresh token expirado.");
    }

    if (!storedToken.user.active) {
      throw new Error("Usuário inativo.");
    }

    await userRepository.revokeRefreshToken(storedToken.id);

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
      description: "Sessão renovada",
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
      throw new Error("Refresh token inválido.");
    }

    if (storedToken.revokedAt) {
      throw new Error("Refresh token inválido.");
    }

    await userRepository.revokeRefreshToken(storedToken.id);

    await auditLogRepository.create({
      entityType: AuditEntityType.USER,
      entityId: storedToken.user.id,
      action: AuditAction.UPDATE,
      userId: storedToken.user.id,
      description: "Logout realizado",
    });

    return {
      message: "Logout realizado com sucesso.",
    };
  },

  async list() {
    return userRepository.findAll();
  },

  async requestPasswordReset(email: string) {
    const user = await userRepository.findByEmailWithPassword(email);

    if (!user || !user.active) {
      return {
        message:
          "Se houver uma conta ativa com esse e-mail, enviaremos as instruções de recuperação.",
      };
    }

    const resetToken = await issuePasswordResetToken(user.id);
    const mailConfiguration = mailService.getConfigurationStatus();

    if (mailConfiguration.mode === "fallback") {
      console.warn(
        `Password reset requested for ${user.email}, but SMTP is not configured in this environment.`,
      );

      await auditLogRepository.create({
        entityType: AuditEntityType.USER,
        entityId: user.id,
        action: AuditAction.UPDATE,
        userId: user.id,
        description:
          "Solicitação de recuperação de senha registrada sem entrega por e-mail",
      });

      return {
        message:
          "Se houver uma conta ativa com esse e-mail, registraremos a solicitação de recuperação. Neste ambiente, contate um administrador para concluir o acesso.",
      };
    }

    if (mailConfiguration.mode === "invalid") {
      console.warn(
        `Incomplete mail configuration for password reset: ${mailConfiguration.issues.join("; ")}`,
      );
      throw new ServiceError(
        `Configuracao de e-mail incompleta: ${mailConfiguration.issues.join("; ")}.`,
        {
          statusCode: 503,
          code: "MAIL_CONFIGURATION_INVALID",
        },
      );
    }

    try {
      await mailService.sendPasswordResetEmail(user.email, {
        name: user.name,
        token: resetToken,
      });
    } catch (error) {
      await userRepository.revokeAllPasswordResetTokensByUserId(user.id);

      if (
        error instanceof ServiceError &&
        error.code === "MAIL_DELIVERY_FAILED"
      ) {
        throw new ServiceError(
          "Falha ao enviar o e-mail de recuperacao de senha.",
          {
            statusCode: 502,
            code: "PASSWORD_RESET_DELIVERY_FAILED",
          },
        );
      }

      throw error;
    }

    await auditLogRepository.create({
      entityType: AuditEntityType.USER,
      entityId: user.id,
      action: AuditAction.UPDATE,
      userId: user.id,
      description: "Solicitação de recuperação de senha enviada por e-mail",
    });

    return {
      message:
        "Se houver uma conta ativa com esse e-mail, enviaremos as instruções de recuperação.",
    };
  },

  async resetPasswordWithToken(token: string, newPassword: string) {
    const tokenHash = hashPasswordResetToken(token);
    const storedToken =
      await userRepository.findPasswordResetTokenByHash(tokenHash);

    if (!storedToken || storedToken.revokedAt || storedToken.usedAt) {
      throw new Error("Token de recuperação inválido.");
    }

    if (storedToken.expiresAt < new Date()) {
      throw new Error("Token de recuperação expirado.");
    }

    if (!storedToken.user.active) {
      throw new Error("Usuário inativo.");
    }

    const updatedUser = await updatePasswordRecord(
      storedToken.user.id,
      newPassword,
    );

    await userRepository.markPasswordResetTokenAsUsed(storedToken.id);
    await userRepository.revokeAllPasswordResetTokensByUserId(
      storedToken.user.id,
    );

    await auditLogRepository.create({
      entityType: AuditEntityType.USER,
      entityId: updatedUser.id,
      action: AuditAction.UPDATE,
      userId: updatedUser.id,
      description: "Senha redefinida via recuperação por e-mail",
    });

    return {
      message: "Senha redefinida com sucesso.",
    };
  },
};
