import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { Role } from "../generated/prisma/enums.js";
import { userRepository } from "../repositories/userRepository.js";

const SALT_ROUNDS = 10;

type CreateUserInput = {
  name: string;
  email: string;
  password: string;
  role?: Role | undefined;
};

export const userService = {
  async createUser(data: CreateUserInput) {
    const existingUser = await userRepository.findByEmailForAuth(data.email);

    if (existingUser) {
      throw new Error("User already exists");
    }

    const passwordHash = await bcrypt.hash(data.password, SALT_ROUNDS);

    return userRepository.create({
      name: data.name,
      email: data.email,
      passwordHash,
      ...(data.role !== undefined && {
        role: data.role,
      }),
    });
  },

  async login(email: string, password: string) {
    const user = await userRepository.findByEmailForAuth(email);

    if (!user) {
      throw new Error("Invalid credentials");
    }

    const passwordMatch = await bcrypt.compare(password, user.passwordHash);

    if (!passwordMatch) {
      throw new Error("Invalid credentials");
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
