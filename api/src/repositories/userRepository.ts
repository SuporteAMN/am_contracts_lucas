import { prisma } from "../config/prisma.js";
import { Role } from "../generated/prisma/enums.js";

const userSafeFields = {
  id: true,
  name: true,
  email: true,
  role: true,
  active: true,
  createdAt: true,
};

type CreateUserData = {
  name: string;
  email: string;
  passwordHash: string;
  role?: Role | undefined;
};

export const userRepository = {
  async findAllPublic() {
    return prisma.user.findMany({
      select: userSafeFields,
    });
  },

  async findByEmailForAuth(email: string) {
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
        ...(data.role !== undefined && {
          role: data.role,
        }),
      },
      select: userSafeFields,
    });
  },
};
