import Link from "next/link";
import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { flagLabels, flagTone, type ResultFlagName } from "./labels";
import { formatWhen } from "./time";

const priorities = ["STAT", "URGENT", "ROUTINE"] as const;
const statuses = ["ORDERED", "IN_PROGRESS", "COMPLETED", "CANCELLED"] as const;

const priorityLabels = { STAT: "STAT", URGENT: "Urgent", ROUTINE: "Routine" } as const;
const statusLabels = {
  ORDERED: "Ordered",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
} as const;

export default function LaboratoryPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; priority?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Worklist searchParams={searchParams} />
    </Suspense>
  );
}

async function Worklist({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; priority?: string }>;
}) {
  const user = await requireModule("laboratory");
  const params = await searchParams;
  const status = statuses.find((item) => item === params.status);
  const priority = priorities.find((item) => item === params.priority);
  const orders = await prisma.order.findMany({
    where: {
      type: "LAB",
      ...(status ? { status } : params.status === "ALL" ? {} : { status: { not: "CANCELLED" } }),
      ...(priority ? { priority } : {}),
    },
    include: {
      patient: { select: { fullName: true, mrn: true } },
      labTest: { select: { name: true, code: true } },
      specimen: { select: { accessionNumber: true } },
      labResult: { select: { flag: true, releasedAt: true } },
    },
  });
  orders.sort((left, right) => {
    const priorityGap = priorities.indexOf(left.priority) - priorities.indexOf(right.priority);
    if (priorityGap !== 0) {
      return priorityGap;
    }
    return left.orderedAt.getTime() - right.orderedAt.getTime();
  });
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "Order",
    entityId: "list",
    details: {
      ...(status ? { status } : {}),
      ...(priority ? { priority } : {}),
    },
  });

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">Laboratory worklist</h1>
        <p className="text-sm text-slate-600">Incoming lab orders. STAT is listed first.</p>
      </div>
      <div className="flex flex-col gap-2">
        <nav className="flex flex-wrap gap-2" aria-label="Order status">
          <Filter href={filterHref(undefined, priority)} current={!status && params.status !== "ALL"} label="Open" />
          {statuses.map((item) => (
            <Filter key={item} href={filterHref(item, priority)} current={status === item} label={statusLabels[item]} />
          ))}
          <Filter href={filterHref("ALL", priority)} current={params.status === "ALL"} label="All" />
        </nav>
        <nav className="flex flex-wrap gap-2" aria-label="Priority">
          <Filter href={filterHref(params.status, undefined)} current={!priority} label="Any priority" />
          {priorities.map((item) => (
            <Filter key={item} href={filterHref(params.status, item)} current={priority === item} label={priorityLabels[item]} />
          ))}
        </nav>
      </div>
      {user.role === "DOCTOR" ? (
        <Link href="/laboratory/notifications" className="text-sm font-medium text-blue-800">
          Critical alerts
        </Link>
      ) : null}
      {orders.length === 0 ? (
        <p className="text-sm text-slate-600">No lab orders match this filter.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-blue-100 bg-white">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-blue-50 text-blue-950">
              <tr>
                {["Priority", "Patient", "Test", "Status", "Ordered", "Specimen", "Flag"].map((header) => (
                  <th key={header} className="px-3 py-2 font-medium">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => {
                const flag = order.labResult?.flag as ResultFlagName | undefined;
                return (
                  <tr key={order.id} className="border-t border-blue-50">
                    <td className={`px-3 py-2 ${order.priority === "STAT" ? "font-semibold text-red-800" : ""}`}>
                      {priorityLabels[order.priority]}
                    </td>
                    <td className="px-3 py-2">
                      <Link href={`/laboratory/${order.id}`} className="font-medium text-blue-800">
                        {order.patient.fullName}
                      </Link>
                      <span className="text-slate-600"> · {order.patient.mrn}</span>
                    </td>
                    <td className="px-3 py-2">
                      {order.labTest?.name} ({order.labTest?.code})
                    </td>
                    <td className="px-3 py-2">{statusLabels[order.status]}</td>
                    <td className="px-3 py-2">{formatWhen(order.orderedAt)}</td>
                    <td className="px-3 py-2">{order.specimen?.accessionNumber ?? "—"}</td>
                    <td className={`px-3 py-2 ${flag ? flagTone(flag) : ""}`}>{flag ? flagLabels[flag] : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}

function filterHref(status: string | undefined, priority: string | undefined) {
  const params = new URLSearchParams();
  if (status) {
    params.set("status", status);
  }
  if (priority) {
    params.set("priority", priority);
  }
  const query = params.toString();
  return query ? `/laboratory?${query}` : "/laboratory";
}

function Filter({ href, current, label }: { href: string; current: boolean; label: string }) {
  return (
    <Link
      href={href}
      className={`rounded-md px-3 py-1.5 text-sm ${current ? "bg-blue-700 text-white" : "border border-blue-100 text-blue-900"}`}
      aria-current={current ? "page" : undefined}
    >
      {label}
    </Link>
  );
}
