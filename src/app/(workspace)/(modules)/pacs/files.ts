import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

export function pacsRoot() {
  return path.join(process.cwd(), "storage", "pacs");
}

export function safePacsPath(relativePath: string) {
  const root = path.resolve(pacsRoot());
  const full = path.resolve(root, relativePath);
  if (full !== root && !full.startsWith(`${root}${path.sep}`)) {
    throw new Error("Invalid image path.");
  }
  return full;
}

export async function writePacsFile(relativePath: string, bytes: Uint8Array) {
  const full = safePacsPath(relativePath);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, bytes);
}

export async function readPacsFile(relativePath: string) {
  return readFile(safePacsPath(relativePath));
}

export async function removePacsFile(relativePath: string) {
  await unlink(safePacsPath(relativePath)).catch(() => undefined);
}
