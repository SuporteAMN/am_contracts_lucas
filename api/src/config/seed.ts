import "dotenv/config";
import bcrypt from "bcrypt";
import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../generated/prisma/client.js";
import { PartnerType, Role } from "../generated/prisma/enums.js";
import { validatePasswordComplexity } from "../utils/passwordPolicy.js";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
  const adminName = process.env.SEED_ADMIN_NAME ?? "Administrador";
  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? "admin@contracts.local";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  const institutionalPartnerName =
    process.env.DEFAULT_CONTRACTING_PARTNER_NAME ??
    "Associação Abrigo do Marinheiro - AMN";

  if (!adminPassword) {
    throw new Error(
      "SEED_ADMIN_PASSWORD must be defined explicitly before running the seed.",
    );
  }

  const existingInstitutionalPartner = await prisma.partner.findFirst({
    where: { name: institutionalPartnerName },
  });

  if (!existingInstitutionalPartner) {
    const institutionalPartner = await prisma.partner.create({
      data: {
        name: institutionalPartnerName,
        type: PartnerType.ENTIDADE,
        active: true,
        notes:
          "Parceiro institucional padrão utilizado como contratante nos contratos principais.",
      },
    });

    console.log("Parceiro institucional seed executado com sucesso:");
    console.log({
      id: institutionalPartner.id,
      name: institutionalPartner.name,
      type: institutionalPartner.type,
      active: institutionalPartner.active,
    });
  } else {
    console.log("Parceiro institucional mantido sem alterar dados existentes:");
    console.log({
      id: existingInstitutionalPartner.id,
      name: existingInstitutionalPartner.name,
      type: existingInstitutionalPartner.type,
      active: existingInstitutionalPartner.active,
    });
  }

  const existingAdmin = await prisma.user.findUnique({
    where: { email: adminEmail },
  });

  if (existingAdmin) {
    console.log("Admin seed mantido sem alterar credenciais existentes:");
    console.log({
      id: existingAdmin.id,
      name: existingAdmin.name,
      email: existingAdmin.email,
      role: existingAdmin.role,
      active: existingAdmin.active,
    });
    return;
  }

  validatePasswordComplexity(adminPassword);

  const passwordHash = await bcrypt.hash(adminPassword, 10);

  const admin = await prisma.user.create({
    data: {
      name: adminName,
      email: adminEmail,
      passwordHash,
      role: Role.ADMIN,
      active: true,
      mustChangePassword: true,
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
