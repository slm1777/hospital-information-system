import Link from "next/link";
import { prisma } from "@/lib/prisma";

export async function RadiologyReportAlert({ userId }: { userId: string }) {
  const count = await prisma.notification.count({
    where: { userId, readAt: null, kind: "RADIOLOGY_REPORT" },
  });
  if (count === 0) {
    return null;
  }
  return (
    <Link href="/radiology/notifications" className="shrink-0 rounded-md bg-blue-800 px-2 py-1 text-xs font-semibold text-white">
      Report {count}
    </Link>
  );
}
