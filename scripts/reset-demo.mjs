import { rm } from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
await rm(path.join(root, "storage", "pacs"), { recursive: true, force: true });

const child = spawn("npx prisma migrate reset --force", {
  cwd: root,
  stdio: "inherit",
  shell: true,
});

const code = await new Promise((resolve) => {
  child.on("close", resolve);
});
process.exit(typeof code === "number" ? code : 1);
