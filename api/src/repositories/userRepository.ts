import { prisma } from "../config/prisma.js";

const userSafeFields = {
  id: true,
  name: true,
  email: true,
  role: true,
  active: true,
  createdAt: true,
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

  async create(data: { name: string; email: string; passwordHash: string }) {
    return prisma.user.create({
      data,
      select: userSafeFields,
    });
  },
};
