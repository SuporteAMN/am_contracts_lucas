import { userRepository } from "../repositories/userRepository.js";

export const userService = {
  async createUser(name: string, email: string, password: string) {
    const existingUser = await userRepository.findByEmail(email);

    if (existingUser) {
      throw new Error("E-mail já cadastrado");
    }

    return userRepository.create({
      name,
      email,
      passwordHash: password,
    });
  },
};
