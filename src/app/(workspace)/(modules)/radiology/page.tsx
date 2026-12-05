import Link from "next/link";
import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { modalityLabels, stepLabels, steps, type RadiologyStepName } from "./labels";
import { formatWhen } from "./time";

const priorities = ["STAT", "URGENT", "ROUTINE"] as const;

export default function RadiologyPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <StatusBoard />
    </Suspense>
  );
}

async function StatusBoard() {
  const user = await requireModule("radiology");
  const orders = await prisma.order.findMany({
    where: { type: "RADIOLOGY", status: { not: "CANCELLED" } },
    include: {
      patient: { select: { fullName: true, mrn: true } },
      radiologyExam: { select: { name: true, modality: true } },
      radiologyStudy: { select: { status: true, scheduledStart: true, room: { select: { name: true } } } },
    },
    orderBy: { orderedAt: "asc" },
    take: 100,
  });
  orders.sort((left, right) => priorities.indexOf(left.priority) - priorities.indexOf(right.priority));
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "Order",
    entityId: "list",
    details: { type: "RADIOLOGY" },
  });
  const columns = steps.map((step) => ({
    step,
    orders: orders.filter((order) => (order.radiologyStudy?.status ?? "ORDERED") === step),
  }));

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-10">
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">Radiology status board</h1>
        <p className="text-sm text-slate-600">Exams move from ordered to delivered. STAT is listed first in each column.</p>
      </div>
      {user.role === "DOCTOR" ? (
        <Link href="/radiology/notifications" className="text-sm font-medium text-blue-800">
          Report alerts
        </Link>
      ) : null}
      <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
        {columns.map((column) => (
          <section key={column.step} className="flex flex-col gap-2 rounded-lg border border-blue-100 bg-blue-50/40 p-3">
            <h2 className="text-sm font-semibold text-blue-950">
              {stepLabels[column.step]} <span className="font-normal text-slate-600">{column.orders.length}</span>
            </h2>
            {column.orders.length === 0 ? (
              <p className="text-xs text-slate-500">None</p>
            ) : (
              column.orders.map((order) => (
                <Link
                  key={order.id}
                  href={`/radiology/${order.id}`}
                  className="rounded-md border border-blue-100 bg-white p-2 text-sm"
                >
                  <p className={order.priority === "STAT" ? "font-semibold text-red-800" : "font-medium text-blue-950"}>
                    {order.patient.fullName}
                  </p>
                  <p className="text-slate-600">{order.patient.mrn}</p>
                  <p>
                    {order.radiologyExam ? modalityLabels[order.radiologyExam.modality] : ""} {order.radiologyExam?.name}
                  </p>
                  <p className="text-xs text-slate-500">{stepLabels[column.step as RadiologyStepName]}</p>
                  {order.radiologyStudy?.scheduledStart ? (
                    <p className="text-xs text-slate-500">
                      {order.radiologyStudy.room?.name} · {formatWhen(order.radiologyStudy.scheduledStart)}
                    </p>
                  ) : null}
                </Link>
              ))
            )}
          </section>
        ))}
      </div>
    </main>
  );
}
