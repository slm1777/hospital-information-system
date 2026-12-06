import { notFound } from "next/navigation";
import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { money } from "../../dates";
import { CancelPoForm, ReceivePoForm } from "../../forms";
import { purchaseStatusLabels } from "../../labels";
import { InventoryNav } from "../../nav";

export default function PurchaseOrderPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <PurchaseOrder params={params} />
    </Suspense>
  );
}

async function PurchaseOrder({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireModule("inventory");
  const { id } = await params;
  const order = await prisma.purchaseOrder.findUnique({
    where: { id },
    include: { supplier: true, lines: { include: { item: true } } },
  });
  if (!order) {
    notFound();
  }
  const stores = await prisma.store.findMany({ orderBy: { name: "asc" } });
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "PurchaseOrder",
    entityId: order.id,
    details: { number: order.number, status: order.status },
  });
  const open = order.status === "OPEN" || order.status === "PARTIAL";
  const nothingReceived = order.lines.every((line) => line.quantityReceived === 0);

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <InventoryNav current="orders" />
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">{order.number}</h1>
        <p className="text-sm text-slate-600">
          {order.supplier.name} · {purchaseStatusLabels[order.status]}
        </p>
      </div>
      <div className="overflow-x-auto rounded-lg border border-blue-100 bg-white">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-blue-50 text-blue-950">
            <tr>
              {["Item", "Ordered", "Received", "Unit cost"].map((header) => (
                <th key={header} className="px-3 py-2 font-medium">
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {order.lines.map((line) => (
              <tr key={line.id} className="border-t border-blue-50">
                <td className="px-3 py-2">{line.item.name}</td>
                <td className="px-3 py-2">{line.quantityOrdered}</td>
                <td className="px-3 py-2">{line.quantityReceived}</td>
                <td className="px-3 py-2">{money(line.unitCost)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {open ? (
        <section className="rounded-lg border border-blue-100 bg-white p-4">
          <h2 className="mb-3 font-semibold text-blue-950">Receive</h2>
          <ReceivePoForm
            orderId={order.id}
            stores={stores.map((store) => ({ id: store.id, label: store.name }))}
            lines={order.lines
              .filter((line) => line.quantityReceived < line.quantityOrdered)
              .map((line) => ({
                id: line.id,
                label: `${line.item.name} · ${line.quantityOrdered - line.quantityReceived} open`,
              }))}
          />
        </section>
      ) : null}
      {open && nothingReceived ? (
        <section className="rounded-lg border border-blue-100 bg-white p-4">
          <h2 className="mb-3 font-semibold text-blue-950">Cancel</h2>
          <CancelPoForm orderId={order.id} />
        </section>
      ) : null}
    </main>
  );
}
