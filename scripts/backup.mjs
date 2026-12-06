import { access, cp, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const dest = path.join(root, "backups", stamp);

async function exists(file) {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

const database = path.join(root, "prisma", "dev.db");
if (!(await exists(database))) {
  console.error("Database file prisma/dev.db was not found.");
  process.exit(1);
}

await mkdir(dest, { recursive: true });
await cp(database, path.join(dest, "dev.db"));

const images = path.join(root, "storage", "pacs");
if (await exists(images)) {
  await cp(images, path.join(dest, "pacs"), { recursive: true });
} else {
  console.log("No PACS storage folder to copy.");
}

console.log(dest);
