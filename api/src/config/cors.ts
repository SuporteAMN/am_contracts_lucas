import type { CorsOptions } from "cors";

const defaultAllowedOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
];

function isPrivateLanOrigin(origin: string) {
  try {
    const url = new URL(origin);

    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return false;
    }

    if (url.port !== "5173") {
      return false;
    }

    const host = url.hostname;

    return (
      /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host) ||
      /^192\.168\.\d{1,3}\.\d{1,3}$/.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(host)
    );
  } catch {
    return false;
  }
}

function getAllowedOrigins() {
  const configuredOrigins = process.env.CORS_ALLOWED_ORIGINS;

  if (!configuredOrigins) {
    // Local frontend defaults keep development simple without opening CORS globally.
    return defaultAllowedOrigins;
  }

  return Array.from(
    new Set([
      ...configuredOrigins
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean),
      ...defaultAllowedOrigins,
    ]),
  );
}

const allowedOrigins = getAllowedOrigins();

export const corsOptions: CorsOptions = {
  origin(origin, callback) {
    // Requests from tools like curl/Postman usually have no Origin header.
    if (!origin) {
      return callback(null, true);
    }

    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    if (isPrivateLanOrigin(origin)) {
      return callback(null, true);
    }

    return callback(new Error("Origin not allowed by CORS"));
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  exposedHeaders: ["Content-Disposition", "Content-Type"],
  credentials: true,
};
