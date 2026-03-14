import crypto from "node:crypto";

const PASSWORD_POLICY_REGEX = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

export const DEFAULT_USER_PASSWORD =
  process.env.DEFAULT_USER_PASSWORD ?? "ChangeMe@123";

export const PASSWORD_MAX_AGE_DAYS = Number(
  process.env.PASSWORD_MAX_AGE_DAYS ?? "90",
);

export function validatePasswordComplexity(password: string) {
  if (!PASSWORD_POLICY_REGEX.test(password)) {
    throw new Error(
      "Password must be at least 8 characters long and include an uppercase letter, a number, and a special character",
    );
  }
}

export function isPasswordExpired(passwordChangedAt: Date) {
  const maxAgeInMilliseconds =
    PASSWORD_MAX_AGE_DAYS * 24 * 60 * 60 * 1000;

  return Date.now() - passwordChangedAt.getTime() >= maxAgeInMilliseconds;
}

export function generateTemporaryPassword() {
  while (true) {
    const candidate = `${crypto.randomBytes(4).toString("hex")}A@9`;

    if (PASSWORD_POLICY_REGEX.test(candidate)) {
      return candidate;
    }
  }
}
