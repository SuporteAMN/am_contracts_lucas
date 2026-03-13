import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import { Role } from "../../generated/prisma/enums.js";
import { userRepository } from "./userRepository.js";

const SALT_ROUNDS = 10;
type JwtExpiresIn = Exclude<jwt.SignOptions["expiresIn"], undefined>;

const ACCESS_TOKEN_EXPIRES_IN = (
  process.env.ACCESS_TOKEN_EXPIRES_IN ?? "1h"
) as JwtExpiresIn;
const REFRESH_TOKEN_TTL_DAYS = Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? "30");

type CreateUserInput = {
  name: string;
  email: string;
  password: string;
  role?: Role;
};

function hashRefreshToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function createAccessToken(user: { id: string; email: string; role: Role }) {
  const signOptions: jwt.SignOptions = {};
  signOptions.expiresIn = ACCESS_TOKEN_EXPIRES_IN;

  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
    },
    process.env.JWT_SECRET as string,
    signOptions,
  );
}

async function issueRefreshToken(userId: string) {
  const refreshToken = crypto.randomBytes(48).toString("hex");
  const tokenHash = hashRefreshToken(refreshToken);
  const expiresAt = new Date(
    Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
  );

  await userRepository.createRefreshToken({
    userId,
    tokenHash,
    expiresAt,
  });

  return refreshToken;
}

export const userService = {
  async create(data: CreateUserInput) {
    const existingUser = await userRepository.findByEmailWithPassword(data.email);

    if (existingUser) {
      throw new Error("User already exists");
    }

    const passwordHash = await bcrypt.hash(data.password, SALT_ROUNDS);

    return userRepository.create({
      name: data.name,
      email: data.email,
      passwordHash,
      role: data.role ?? Role.VIEWER,
    });
  },

  async login(email: string, password: string) {
    const user = await userRepository.findByEmailWithPassword(email);

    if (!user) {
      throw new Error("Invalid credentials");
    }

    if (!user.active) {
      throw new Error("User is inactive");
    }

    const passwordMatch = await bcrypt.compare(password, user.passwordHash);

    if (!passwordMatch) {
      throw new Error("Invalid credentials");
    }

    const token = createAccessToken(user);
    const refreshToken = await issueRefreshToken(user.id);

    return {
      token,
      accessToken: token,
      refreshToken,
    };
  },

  async refreshSession(refreshToken: string) {
    const tokenHash = hashRefreshToken(refreshToken);
    const storedToken = await userRepository.findRefreshTokenByHash(tokenHash);

    if (!storedToken) {
      throw new Error("Invalid refresh token");
    }

    if (storedToken.revokedAt) {
      throw new Error("Invalid refresh token");
    }

    if (storedToken.expiresAt < new Date()) {
      throw new Error("Refresh token expired");
    }

    if (!storedToken.user.active) {
      throw new Error("User is inactive");
    }

    await userRepository.revokeRefreshToken(storedToken.id);

    const token = createAccessToken({
      id: storedToken.user.id,
      email: storedToken.user.email,
      role: storedToken.user.role,
    });
    const nextRefreshToken = await issueRefreshToken(storedToken.user.id);

    return {
      token,
      accessToken: token,
      refreshToken: nextRefreshToken,
    };
  },

  async logout(refreshToken: string) {
    const tokenHash = hashRefreshToken(refreshToken);
    const storedToken = await userRepository.findRefreshTokenByHash(tokenHash);

    if (!storedToken) {
      throw new Error("Invalid refresh token");
    }

    if (storedToken.revokedAt) {
      throw new Error("Invalid refresh token");
    }

    await userRepository.revokeRefreshToken(storedToken.id);

    return {
      message: "Logged out successfully",
    };
  },

  async list() {
    return userRepository.findAll();
  },
};
