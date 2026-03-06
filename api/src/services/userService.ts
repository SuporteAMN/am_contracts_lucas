import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { userRepository } from "../repositories/userRepository.js";

const SALT_ROUNDS = 10;

export const userService = {
  async createUser(data: { name: string; email: string; password: string }) {
    const existingUser = await userRepository.findByEmailForAuth(data.email);

    if (existingUser) {
      throw new Error("E-mail já cadastrado");
    }

    const passwordHash = await bcrypt.hash(data.password, SALT_ROUNDS);

    return userRepository.create({
      name: data.name,
      email: data.email,
      passwordHash,
    });
  },

  async login(email: string, password: string) {
    const user = await userRepository.findByEmailForAuth(email);

    if (!user) {
      throw new Error("Credenciais inválidas");
    }

    const passwordMatch = await bcrypt.compare(password, user.passwordHash);

    if (!passwordMatch) {
      throw new Error("Credenciais inválidas");
    }

    const token = jwt.sign(
      {
        sub: user.id,
        email: user.email,
        role: user.role,
      },
      process.env.JWT_SECRET as string,
      { expiresIn: "1h" },
    );

    return {
      token,
    };
  },

  async listUsers() {
    return userRepository.findAllPublic();
  },
};
