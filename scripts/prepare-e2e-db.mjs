import { copyFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
copyFileSync(path.join(root, "prisma", "dev.db"), path.join(root, "prisma", "e2e.db"));

process.env.DATABASE_URL = "file:./e2e.db";
const prisma = new PrismaClient();
await prisma.doctorSchedule.updateMany({ data: { endMinutes: 23 * 60 } });
await prisma.$disconnect();
