import Link from "next/link";
import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { PharmacyNav } from "./nav";
import { formatWhen } from "./time";

export default function PharmacyPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Worklist />
    </Suspense>
  );
}

async function Worklist() {
  const user = await requireModule("pharmacy");
  const orders = await prisma.order.findMany({
    where: { type: "MEDICATION", status: { in: ["ORDERED", "IN_PROGRESS"] } },
    include: {
      patient: { select: { fullName: true, mrn: true } },
      formularyDrug: { select: { genericName: true, brand: true, strength: true } },
      pharmacyFill: { select: { status: true } },
    },
    orderBy: { orderedAt: "asc" },
  });
  orders.sort((left, right) => {
    const rank = { STAT: 0, URGENT: 1, ROUTINE: 2 } as const;
    const gap = rank[left.priority] - rank[right.priority];
    return gap === 0 ? left.orderedAt.getTime() - right.orderedAt.getTime() : gap;
  });
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "PharmacyFill",
    entityId: "list",
  });

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">Pharmacy worklist</h1>
        <p className="text-sm text-slate-600">Medication orders waiting for verification or dispensing. STAT is listed first.</p>
      </div>
      <PharmacyNav current="worklist" />
      {orders.length === 0 ? (
        <p className="text-sm text-slate-600">No medication orders are waiting.</p>
      ) : (
        <OrderTable orders={orders} />
      )}
      <Completed />
    </main>
  );
}

function OrderTable({
  orders,
}: {
  orders: {
    id: string;
    priority: string;
    orderedAt: Date;
    medicationName: string;
    dose: string;
    patient: { fullName: string; mrn: string };
    formularyDrug: { genericName: string; brand: string; strength: string } | null;
    pharmacyFill: { status: string } | null;
  }[];
}) {
  return (
    <div className="overflow-x-auto rounded-lg border border-blue-100 bg-white">
      <table className="w-full border-collapse text-left text-sm">
        <thead className="bg-blue-50 text-blue-950">
          <tr>
            {["Patient", "Medicine", "Dose", "Priority", "Status", "Ordered"].map((header) => (
              <th key={header} className="px-3 py-2 font-medium">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {orders.map((order) => (
            <tr key={order.id} className="border-t border-blue-50">
              <td className="px-3 py-2">
                <Link href={`/pharmacy/${order.id}`} className="font-medium text-blue-800">
                  {order.patient.fullName}
                </Link>
                <p className="text-slate-600">{order.patient.mrn}</p>
              </td>
              <td className="px-3 py-2">
                {order.formularyDrug ? `${order.formularyDrug.genericName} (${order.formularyDrug.brand}) ${order.formularyDrug.strength}` : order.medicationName}
              </td>
              <td className="px-3 py-2">{order.dose}</td>
              <td className="px-3 py-2">{order.priority}</td>
              <td className="px-3 py-2">{order.pharmacyFill?.status === "VERIFIED" ? "Verified" : "Awaiting verification"}</td>
              <td className="px-3 py-2">{formatWhen(order.orderedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

async function Completed() {
  const orders = await prisma.order.findMany({
    where: { type: "MEDICATION", pharmacyFill: { status: { in: ["DISPENSED", "REJECTED"] } } },
    include: {
      patient: { select: { fullName: true, mrn: true } },
      formularyDrug: { select: { genericName: true, strength: true } },
      pharmacyFill: { select: { status: true, quantity: true } },
    },
    orderBy: { updatedAt: "desc" },
    take: 20,
  });
  if (orders.length === 0) {
    return null;
  }
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold text-blue-950">Recent dispensing</h2>
      <ul className="flex flex-col gap-2 text-sm">
        {orders.map((order) => (
          <li key={order.id}>
            <Link href={`/pharmacy/${order.id}`} className="font-medium text-blue-800">
              {order.patient.fullName}
            </Link>
            {` · ${order.formularyDrug?.genericName ?? order.medicationName} ${order.formularyDrug?.strength ?? ""} · ${order.pharmacyFill?.status === "DISPENSED" ? `Dispensed ${order.pharmacyFill.quantity ?? ""}` : "Rejected"}`}
          </li>
        ))}
      </ul>
    </section>
  );
}
