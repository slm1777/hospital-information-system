import { connection } from "next/server";
import { prisma } from "@/lib/prisma";

export async function DatabaseStatus() {
  await connection();

  let connected = false;
  try {
    await prisma.$queryRaw`SELECT 1`;
    connected = true;
  } catch {
    connected = false;
  }

  if (connected) {
    return (
      <p className="text-sm">
        <span className="font-medium">Database:</span> connected
      </p>
    );
  }

  return (
    <p className="text-sm">
      <span className="font-medium">Database:</span> connection failed. Check
      that <code>DATABASE_URL</code> is set and run <code>npx prisma db push</code>.
    </p>
  );
}
