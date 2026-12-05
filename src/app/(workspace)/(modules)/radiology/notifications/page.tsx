import Link from "next/link";
import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { formatWhen } from "../time";

export default function RadiologyNotificationsPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <ReportAlerts />
    </Suspense>
  );
}

async function ReportAlerts() {
  const user = await requireModule("radiology");
  const alerts = await prisma.notification.findMany({
    where: { userId: user.id, kind: "RADIOLOGY_REPORT" },
    orderBy: { createdAt: "desc" },
    take: 30,
    include: { order: { select: { patientId: true } } },
  });
  await prisma.notification.updateMany({
    where: { userId: user.id, kind: "RADIOLOGY_REPORT", readAt: null },
    data: { readAt: new Date() },
  });
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "Notification",
    entityId: "list",
    details: { kind: "RADIOLOGY_REPORT" },
  });

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">Radiology reports</h1>
        <p className="text-sm text-slate-600">Signed reports for the ordering doctor.</p>
      </div>
      <Link href="/radiology" className="text-sm text-blue-800">
        Back to the status board
      </Link>
      {alerts.length === 0 ? (
        <p className="text-sm text-slate-600">No report alerts.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {alerts.map((alert) => (
            <li key={alert.id} className="rounded-lg border border-blue-100 bg-white px-4 py-3 text-sm">
              <p>{alert.body}</p>
              <p className="mt-1 text-slate-600">{formatWhen(alert.createdAt)}</p>
              <Link href={`/patients/${alert.order.patientId}?tab=emr#imaging`} className="mt-2 inline-block font-medium text-blue-800">
                Open the chart
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
