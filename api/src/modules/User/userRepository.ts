import { prisma } from "../../config/prisma.js";
import { Role } from "../../generated/prisma/enums.js";

const userSafeFields = {
  id: true,
  name: true,
  email: true,
  role: true,
  active: true,
  createdAt: true,
  updatedAt: true,
};

type CreateUserData = {
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
};

type CreateRefreshTokenData = {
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

  async createRefreshToken(data: CreateRefreshTokenData) {
    return prisma.refreshToken.create({
      data: {
        userId: data.userId,
        tokenHash: data.tokenHash,
        expiresAt: data.expiresAt,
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
};
