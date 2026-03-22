import "./src/config/env.ts";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx src/config/seed.ts",
  },
  datasource: {
    url: env("DATABASE_URL"),
  },
});
