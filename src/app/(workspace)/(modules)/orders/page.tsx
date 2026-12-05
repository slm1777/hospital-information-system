import Link from "next/link";
import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { canPlaceOrder } from "./access";
import { cancelOrderAction } from "./actions";
import { orderItemLabel } from "./item";
import {
  orderPriorityLabels,
  orderStatusLabels,
  orderTypeLabels,
  type OrderPriorityName,
  type OrderStatusName,
} from "./labels";
import { formatWhen } from "./time";

const types = ["LAB", "RADIOLOGY", "MEDICATION"] as const;

export default function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; error?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <OrderList searchParams={searchParams} />
    </Suspense>
  );
}

async function OrderList({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; error?: string }>;
}) {
  const user = await requireModule("orders");
  const params = await searchParams;
  const type = types.find((item) => item === params.type);
  const orders = await prisma.order.findMany({
    where: type ? { type } : {},
    orderBy: { orderedAt: "desc" },
    take: 50,
    include: {
      patient: { select: { id: true, fullName: true, mrn: true } },
      labTest: { select: { name: true, code: true } },
      radiologyExam: { select: { name: true, modality: true } },
    },
  });
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "Order",
    entityId: "list",
    details: type ? { type } : undefined,
  });
  const place = canPlaceOrder(user.role);

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">Orders</h1>
        <p className="text-sm text-slate-600">Lab, radiology, and medication requests from the chart.</p>
      </div>
      <nav className="flex flex-wrap gap-2" aria-label="Order type">
        <Filter href="/orders" current={!type} label="All" />
        {types.map((item) => (
          <Filter key={item} href={`/orders?type=${item}`} current={type === item} label={orderTypeLabels[item]} />
        ))}
      </nav>
      {params.error ? <p className="text-sm text-destructive">{params.error}</p> : null}
      {orders.length === 0 ? (
        <p className="text-sm text-slate-600">No orders yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-blue-100 bg-white">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-blue-50 text-blue-950">
              <tr>
                {["When", "Patient", "Order", "Priority", "Status", ""].map((header) => (
                  <th key={header || "actions"} className="px-3 py-2 font-medium">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id} className="border-t border-blue-50">
                  <td className="px-3 py-2">{formatWhen(order.orderedAt)}</td>
                  <td className="px-3 py-2">
                    <Link href={`/patients/${order.patient.id}?tab=orders`} className="font-medium text-blue-800">
                      {order.patient.fullName}
                    </Link>
                    <span className="text-slate-600"> · {order.patient.mrn}</span>
                  </td>
                  <td className="px-3 py-2">{orderItemLabel(order)}</td>
                  <td className="px-3 py-2">{orderPriorityLabels[order.priority as OrderPriorityName]}</td>
                  <td className="px-3 py-2">{orderStatusLabels[order.status as OrderStatusName]}</td>
                  <td className="px-3 py-2">
                    {place && order.status === "ORDERED" ? (
                      <form action={cancelOrderAction}>
                        <input type="hidden" name="orderId" value={order.id} />
                        <input type="hidden" name="returnTo" value={type ? `/orders?type=${type}` : "/orders"} />
                        <button type="submit" className="text-blue-800">
                          Cancel
                        </button>
                      </form>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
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
