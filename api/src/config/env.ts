import dotenv from "dotenv";
import path from "node:path";

export function loadEnv() {
  const envFile =
    process.env.APP_ENV_FILE ??
    (process.env.NODE_ENV === "test" ? ".env.test" : ".env");

  dotenv.config({
    path: path.resolve(process.cwd(), envFile),
    override: true,
  });
}

loadEnv();
