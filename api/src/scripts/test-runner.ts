import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";
import { loadEnv } from "../config/env.js";

process.env.NODE_ENV = "test";
process.env.APP_ENV_FILE = ".env.test";

const testEnvPath = path.resolve(process.cwd(), ".env.test");

if (!fs.existsSync(testEnvPath)) {
  throw new Error(
    "api/.env.test not found. Create it from api/.env.test.example before running npm test.",
  );
}

loadEnv();

const env: NodeJS.ProcessEnv = {
  ...process.env,
  NODE_ENV: "test",
  APP_ENV_FILE: ".env.test",
  FRONTEND_BASE_URL: process.env.FRONTEND_BASE_URL ?? "http://localhost:5173",
  MAIL_FROM: process.env.MAIL_FROM ?? "no-reply@amcontracts.test",
};

function executable(baseName: string) {
  return process.platform === "win32" ? `${baseName}.cmd` : baseName;
}

async function run(command: string, args: string[]) {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: process.cwd(),
      env,
      stdio: "inherit",
      shell: process.platform === "win32",
    });

    child.on("exit", (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(new Error(`Command failed: ${command} ${args.join(" ")}`));
    });

    child.on("error", reject);
  });
}

async function ensureTestDatabase() {
  if (!env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required in .env.test");
  }

  const databaseUrl = new URL(env.DATABASE_URL);
  const allowedHosts = new Set(["localhost", "127.0.0.1"]);

  if (!allowedHosts.has(databaseUrl.hostname)) {
    throw new Error(
      `Test DATABASE_URL must use a local host. Received host "${databaseUrl.hostname}".`,
    );
  }

  const databaseName = databaseUrl.pathname.replace(/^\//, "");

  if (!databaseName) {
    throw new Error("Test DATABASE_URL must include a database name");
  }

  if (!/_test($|[_-])|test($|[_-])/.test(databaseName)) {
    throw new Error(
      `Test DATABASE_URL must point to a dedicated test database. Received "${databaseName}".`,
    );
  }

  const adminUrl = new URL(databaseUrl.toString());
  adminUrl.pathname = "/postgres";

  const client = new Client({
    connectionString: adminUrl.toString(),
  });

  await client.connect();

  try {
    const existing = await client.query(
      "select 1 from pg_database where datname = $1",
      [databaseName],
    );

    if (existing.rowCount === 0) {
      const safeDatabaseName = `"${databaseName.replace(/"/g, "\"\"")}"`;
      await client.query(`create database ${safeDatabaseName}`);
    }
  } finally {
    await client.end();
  }
}

async function main() {
  await ensureTestDatabase();
  await run(executable("npx"), [
    "prisma",
    "db",
    "push",
    "--force-reset",
    "--accept-data-loss",
  ]);
  await run(executable("npx"), [
    "tsx",
    "--test",
    "--test-concurrency=1",
    "src/tests/**/*.test.ts",
  ]);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
