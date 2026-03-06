import bcrypt from "bcrypt";
import { userRepository } from "../repositories/userRepository.js";

const SALT_ROUNDS = 10;

export const userService = {
  async createUser(name: string, email: string, password: string) {
    const existingUser = await userRepository.findByEmail(email);

    if (existingUser) {
      throw new Error("E-mail já cadastrado");
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    return userRepository.create({
      name,
      email,
      passwordHash,
    });
  },
};
