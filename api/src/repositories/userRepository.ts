import { prisma } from "../config/prisma.js";

export const userRepository = {
  async findAllPublic() {
    return prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        active: true,
        createdAt: true,
      },
    });
  },

  async findByEmail(email: string) {
    return prisma.user.findUnique({
      where: { email },
    });
  },

  async findById(id: string) {
    return prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        active: true,
        createdAt: true,
      },
    });
  },

  async create(data: { name: string; email: string; passwordHash: string }) {
    return prisma.user.create({
      data,
    });
  },
};
