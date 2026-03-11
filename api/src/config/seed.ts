import bcrypt from "bcrypt";
import { PrismaClient } from "../generated/prisma/client.js";
import { PrismaPg } from "@prisma/adapter-pg";
import { Role } from "../generated/prisma/enums.js";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
  const adminName = process.env.SEED_ADMIN_NAME ?? "Administrador";
  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? "admin@contracts.local";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "Admin@123456";

  const passwordHash = await bcrypt.hash(adminPassword, 10);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      name: adminName,
      role: Role.ADMIN,
      active: true,
      passwordHash,
    },
    create: {
      name: adminName,
      email: adminEmail,
      passwordHash,
      role: Role.ADMIN,
      active: true,
    },
  });

  console.log("Admin seed executado com sucesso:");
  console.log({
    id: admin.id,
    name: admin.name,
    email: admin.email,
    role: admin.role,
    active: admin.active,
  });
}

main()
  .catch((error) => {
    console.error("Erro ao executar seed do admin:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
