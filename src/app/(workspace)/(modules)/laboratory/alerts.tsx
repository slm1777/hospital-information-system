import Link from "next/link";
import { prisma } from "@/lib/prisma";

export async function CriticalResultAlert({ userId }: { userId: string }) {
  const count = await prisma.notification.count({
    where: { userId, readAt: null, kind: "CRITICAL_LAB" },
  });
  if (count === 0) {
    return null;
  }
  return (
    <Link href="/laboratory/notifications" className="shrink-0 rounded-md bg-red-700 px-2 py-1 text-xs font-semibold text-white">
      Critical {count}
    </Link>
  );
}
