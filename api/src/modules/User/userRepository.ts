import { prisma } from "../../config/prisma.js";
import { Role } from "../../generated/prisma/enums.js";

const userSafeFields = {
  id: true,
  name: true,
  email: true,
  role: true,
  active: true,
  mustChangePassword: true,
  passwordChangedAt: true,
  createdAt: true,
  updatedAt: true,
};

type CreateUserData = {
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
};

type UpdateUserData = {
  name?: string;
  email?: string;
  role?: Role;
  active?: boolean;
  mustChangePassword?: boolean;
};

type UpdateUserPasswordData = {
  passwordHash: string;
  previousPasswordHash: string | null;
  passwordChangedAt: Date;
  mustChangePassword: boolean;
};

type CreateRefreshTokenData = {
  userId: string;
  tokenHash: string;
  expiresAt: Date;
};

type CreatePasswordResetTokenData = {
  userId: string;
  tokenHash: string;
  expiresAt: Date;
};

export const userRepository = {
  async findAll() {
    return prisma.user.findMany({
      select: userSafeFields,
    });
  },

  async countActiveAdmins() {
    return prisma.user.count({
      where: {
        role: Role.ADMIN,
        active: true,
      },
    });
  },

  async findByEmailWithPassword(email: string) {
    return prisma.user.findUnique({
      where: { email },
    });
  },

  async findByEmail(email: string) {
    return prisma.user.findUnique({
      where: { email },
      select: userSafeFields,
    });
  },

  async findById(id: string) {
    return prisma.user.findUnique({
      where: { id },
      select: userSafeFields,
    });
  },

  async findByIdWithPassword(id: string) {
    return prisma.user.findUnique({
      where: { id },
    });
  },

  async create(data: CreateUserData) {
    return prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        passwordHash: data.passwordHash,
        role: data.role,
      },
      select: userSafeFields,
    });
  },

  async update(id: string, data: UpdateUserData) {
    return prisma.user.update({
      where: { id },
      data,
      select: userSafeFields,
    });
  },

  async updatePassword(id: string, data: UpdateUserPasswordData) {
    return prisma.user.update({
      where: { id },
      data,
      select: userSafeFields,
    });
  },

  async delete(id: string) {
    return prisma.user.delete({
      where: { id },
      select: userSafeFields,
    });
  },

  async createRefreshToken(data: CreateRefreshTokenData) {
    return prisma.refreshToken.create({
      data: {
        userId: data.userId,
        tokenHash: data.tokenHash,
        expiresAt: data.expiresAt,
      },
    });
  },

  async createPasswordResetToken(data: CreatePasswordResetTokenData) {
    return prisma.passwordResetToken.create({
      data: {
        userId: data.userId,
        tokenHash: data.tokenHash,
        expiresAt: data.expiresAt,
      },
    });
  },

  async findPasswordResetTokenByHash(tokenHash: string) {
    return prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: {
        user: true,
      },
    });
  },

  async revokeAllPasswordResetTokensByUserId(userId: string) {
    return prisma.passwordResetToken.updateMany({
      where: {
        userId,
        revokedAt: null,
        usedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });
  },

  async markPasswordResetTokenAsUsed(id: string) {
    return prisma.passwordResetToken.update({
      where: { id },
      data: {
        usedAt: new Date(),
      },
    });
  },

  async findRefreshTokenByHash(tokenHash: string) {
    return prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: userSafeFields,
        },
      },
    });
  },

  async revokeRefreshToken(id: string) {
    return prisma.refreshToken.update({
      where: { id },
      data: {
        revokedAt: new Date(),
      },
    });
  },

  async revokeAllRefreshTokensByUserId(userId: string) {
    return prisma.refreshToken.updateMany({
      where: {
        userId,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });
  },
};
