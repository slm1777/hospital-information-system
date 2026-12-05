import Link from "next/link";
import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { formatWhen } from "../time";

export default function NotificationsPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <CriticalAlerts />
    </Suspense>
  );
}

async function CriticalAlerts() {
  const user = await requireModule("laboratory");
  const alerts = await prisma.notification.findMany({
    where: { userId: user.id, kind: "CRITICAL_LAB" },
    orderBy: { createdAt: "desc" },
    take: 30,
    include: { order: { select: { id: true, patientId: true } } },
  });
  await prisma.notification.updateMany({
    where: { userId: user.id, kind: "CRITICAL_LAB", readAt: null },
    data: { readAt: new Date() },
  });
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "Notification",
    entityId: "list",
  });

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">Critical results</h1>
        <p className="text-sm text-slate-600">Alerts for the ordering doctor.</p>
      </div>
      <Link href="/laboratory" className="text-sm text-blue-800">
        Back to the worklist
      </Link>
      {alerts.length === 0 ? (
        <p className="text-sm text-slate-600">No critical alerts.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {alerts.map((alert) => (
            <li key={alert.id} className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-950">
              <p>{alert.body}</p>
              <p className="mt-1 text-red-800">{formatWhen(alert.createdAt)}</p>
              <Link href={`/patients/${alert.order.patientId}?tab=emr#results`} className="mt-2 inline-block font-medium text-blue-800">
                Open the chart
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
