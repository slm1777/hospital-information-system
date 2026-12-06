import Link from "next/link";
import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { PurchaseOrderForm } from "../forms";
import { purchaseStatusLabels } from "../labels";
import { InventoryNav } from "../nav";

export default function PurchaseOrdersPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <PurchaseOrders />
    </Suspense>
  );
}

async function PurchaseOrders() {
  const user = await requireModule("inventory");
  const [orders, suppliers, items] = await Promise.all([
    prisma.purchaseOrder.findMany({
      include: { supplier: { select: { name: true } }, lines: { select: { quantityOrdered: true, quantityReceived: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.supplier.findMany({ orderBy: { name: "asc" } }),
    prisma.inventoryItem.findMany({ include: { supplier: { select: { name: true } } }, orderBy: { name: "asc" } }),
  ]);
  await logAction({ userId: user.id, action: "VIEW", entity: "PurchaseOrder", entityId: "list" });

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">Purchase orders</h1>
        <p className="text-sm text-slate-600">Receiving a full or partial quantity adds a batch in the chosen store.</p>
      </div>
      <InventoryNav current="orders" />
      <ul className="flex flex-col gap-2 text-sm">
        {orders.map((order) => {
          const ordered = order.lines.reduce((sum, line) => sum + line.quantityOrdered, 0);
          const received = order.lines.reduce((sum, line) => sum + line.quantityReceived, 0);
          return (
            <li key={order.id} className="rounded-lg border border-blue-100 bg-white px-4 py-3">
              <Link href={`/inventory/orders/${order.id}`} className="font-medium text-blue-800">
                {order.number}
              </Link>
              {` · ${order.supplier.name} · ${purchaseStatusLabels[order.status]} · ${received}/${ordered}`}
            </li>
          );
        })}
      </ul>
      <section className="rounded-lg border border-blue-100 bg-white p-4">
        <h2 className="mb-3 font-semibold text-blue-950">New purchase order</h2>
        <PurchaseOrderForm
          suppliers={suppliers.map((supplier) => ({ id: supplier.id, label: supplier.name }))}
          items={items.map((item) => ({ id: item.id, label: `${item.name} · ${item.supplier.name}` }))}
        />
      </section>
    </main>
  );
}
