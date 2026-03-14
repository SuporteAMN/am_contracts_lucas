import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import { Role } from "../../generated/prisma/enums.js";
import { userRepository } from "./userRepository.js";
import {
  DEFAULT_USER_PASSWORD,
  isPasswordExpired,
  validatePasswordComplexity,
} from "../../utils/passwordPolicy.js";

const SALT_ROUNDS = 10;
type JwtExpiresIn = Exclude<jwt.SignOptions["expiresIn"], undefined>;

const ACCESS_TOKEN_EXPIRES_IN = (
  process.env.ACCESS_TOKEN_EXPIRES_IN ?? "1h"
) as JwtExpiresIn;
const REFRESH_TOKEN_TTL_DAYS = Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? "30");

type CreateUserInput = {
  name: string;
  email: string;
  role?: Role;
};

type UpdateUserInput = {
  name?: string;
  email?: string;
  role?: Role;
  active?: boolean;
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

function buildSessionPayload(user: {
  id: string;
  email: string;
  role: Role;
  mustChangePassword: boolean;
  passwordChangedAt: Date;
}) {
  const token = createAccessToken(user);

  return {
    token,
    accessToken: token,
    mustChangePassword: user.mustChangePassword,
    passwordExpired: isPasswordExpired(user.passwordChangedAt),
  };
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

async function updatePasswordRecord(id: string, newPassword: string) {
  const user = await userRepository.findByIdWithPassword(id);

  if (!user) {
    throw new Error("User not found");
  }

  validatePasswordComplexity(newPassword);

  const matchesCurrentPassword = await bcrypt.compare(
    newPassword,
    user.passwordHash,
  );

  if (matchesCurrentPassword) {
    throw new Error("New password must be different from the current password");
  }

  if (user.previousPasswordHash) {
    const matchesPreviousPassword = await bcrypt.compare(
      newPassword,
      user.previousPasswordHash,
    );

    if (matchesPreviousPassword) {
      throw new Error(
        "New password must be different from the immediately previous password",
      );
    }
  }

  const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  const updatedUser = await userRepository.updatePassword(id, {
    passwordHash,
    previousPasswordHash: user.passwordHash,
    passwordChangedAt: new Date(),
    mustChangePassword: false,
  });

  await userRepository.revokeAllRefreshTokensByUserId(id);

  return updatedUser;
}

export const userService = {
  async create(data: CreateUserInput) {
    const existingUser = await userRepository.findByEmailWithPassword(data.email);

    if (existingUser) {
      throw new Error("User already exists");
    }

    validatePasswordComplexity(DEFAULT_USER_PASSWORD);

    const passwordHash = await bcrypt.hash(DEFAULT_USER_PASSWORD, SALT_ROUNDS);

    const user = await userRepository.create({
      name: data.name,
      email: data.email,
      passwordHash,
      role: data.role ?? Role.VIEWER,
    });

    return {
      user,
      temporaryPassword: DEFAULT_USER_PASSWORD,
    };
  },

  async update(id: string, data: UpdateUserInput) {
    const existingUser = await userRepository.findById(id);

    if (!existingUser) {
      throw new Error("User not found");
    }

    if (data.email) {
      const userWithSameEmail = await userRepository.findByEmailWithPassword(
        data.email,
      );

      if (userWithSameEmail && userWithSameEmail.id !== id) {
        throw new Error("Email already in use");
      }
    }

    return userRepository.update(id, data);
  },

  async delete(id: string) {
    const existingUser = await userRepository.findById(id);

    if (!existingUser) {
      throw new Error("User not found");
    }

    return userRepository.delete(id);
  },

  async changeOwnPassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ) {
    const user = await userRepository.findByIdWithPassword(userId);

    if (!user) {
      throw new Error("User not found");
    }

    const currentPasswordMatches = await bcrypt.compare(
      currentPassword,
      user.passwordHash,
    );

    if (!currentPasswordMatches) {
      throw new Error("Current password is invalid");
    }

    const updatedUser = await updatePasswordRecord(user.id, newPassword);
    const refreshToken = await issueRefreshToken(user.id);

    return {
      ...buildSessionPayload(updatedUser),
      refreshToken,
    };
  },

  async changePasswordByAdmin(id: string, newPassword: string) {
    return updatePasswordRecord(id, newPassword);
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

    const session = buildSessionPayload(user);
    const refreshToken = await issueRefreshToken(user.id);

    return {
      ...session,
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

    const session = buildSessionPayload({
      id: storedToken.user.id,
      email: storedToken.user.email,
      role: storedToken.user.role,
      mustChangePassword: storedToken.user.mustChangePassword,
      passwordChangedAt: storedToken.user.passwordChangedAt,
    });
    const nextRefreshToken = await issueRefreshToken(storedToken.user.id);

    return {
      ...session,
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
