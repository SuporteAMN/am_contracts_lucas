import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";

export function loadEnv() {
  const envFile =
    process.env.APP_ENV_FILE ??
    (process.env.NODE_ENV === "test" ? ".env.test" : ".env");

  if (envFile !== ".env") {
    const sharedEnvPath = path.resolve(process.cwd(), "..", ".env");

    if (fs.existsSync(sharedEnvPath)) {
      dotenv.config({
        path: sharedEnvPath,
        override: false,
        quiet: true,
      });
    }
  }

  dotenv.config({
    path: path.resolve(process.cwd(), envFile),
    override: true,
    quiet: true,
  });

  if (!process.env.MINIO_ACCESS_KEY && process.env.MINIO_ROOT_USER) {
    process.env.MINIO_ACCESS_KEY = process.env.MINIO_ROOT_USER;
  }

  if (!process.env.MINIO_SECRET_KEY && process.env.MINIO_ROOT_PASSWORD) {
    process.env.MINIO_SECRET_KEY = process.env.MINIO_ROOT_PASSWORD;
  }
}
