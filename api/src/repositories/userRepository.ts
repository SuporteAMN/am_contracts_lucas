import { prisma } from "../config/prisma.js";

export const userRepository = {
  async findAll() {
    return prisma.user.findMany();
  },

  async findByEmail(email: string) {
    return prisma.user.findUnique({
      where: { email },
    });
  },

  async create(data: { name: string; email: string; passwordHash: string }) {
    return prisma.user.create({
      data,
    });
  },
};
