import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { addDays, formatDate, todayStamp } from "./dates";
import { InventoryNav } from "./nav";

export default function InventoryPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Alerts />
    </Suspense>
  );
}

async function Alerts() {
  const user = await requireModule("inventory");
  const today = todayStamp();
  const soon = addDays(today, 90);
  const maintenanceSoon = addDays(today, 30);
  const [items, batches, equipment] = await Promise.all([
    prisma.inventoryItem.findMany({ include: { batches: { select: { quantity: true, expiryDate: true } } } }),
    prisma.stockBatch.findMany({
      where: { quantity: { gt: 0 }, expiryDate: { not: null } },
      include: { item: { select: { name: true } }, store: { select: { name: true } } },
      orderBy: { expiryDate: "asc" },
    }),
    prisma.equipment.findMany({
      where: { maintenanceDue: { lte: maintenanceSoon } },
      include: { item: { select: { name: true } }, store: { select: { name: true } } },
      orderBy: { maintenanceDue: "asc" },
    }),
  ]);
  await logAction({ userId: user.id, action: "VIEW", entity: "InventoryItem", entityId: "alerts" });

  const low = items
    .map((item) => {
      const onHand = item.batches.reduce((sum, batch) => {
        if (batch.quantity <= 0 || (batch.expiryDate && batch.expiryDate < today)) {
          return sum;
        }
        return sum + batch.quantity;
      }, 0);
      return { id: item.id, name: item.name, onHand, reorderLevel: item.reorderLevel };
    })
    .filter((item) => item.onHand < item.reorderLevel);

  const expiring = batches.filter((batch) => batch.expiryDate && batch.expiryDate >= today && batch.expiryDate <= soon);
  const expired = batches.filter((batch) => batch.expiryDate && batch.expiryDate < today);

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">Inventory alerts</h1>
        <p className="text-sm text-slate-600">Usable stock below the reorder level, batches expiring within 90 days, and expired batches.</p>
      </div>
      <InventoryNav current="alerts" />
      <AlertList title="Below reorder level" empty="Every item is at or above its reorder level.">
        {low.map((item) => (
          <li key={item.id}>
            <Link href={`/inventory/items/${item.id}`} className="font-medium text-blue-800">
              {item.name}
            </Link>
            {` · ${item.onHand} on hand · reorder ${item.reorderLevel}`}
          </li>
        ))}
      </AlertList>
      <AlertList title="Expiring within 90 days" empty="No usable batch expires in the next 90 days.">
        {expiring.map((batch) => (
          <li key={batch.id}>
            {batch.item.name} · {batch.batchNumber} · {batch.store.name} · {batch.quantity} · {batch.expiryDate ? formatDate(batch.expiryDate) : ""}
          </li>
        ))}
      </AlertList>
      <AlertList title="Expired" empty="No expired quantity is still on hand.">
        {expired.map((batch) => (
          <li key={batch.id} className="text-red-700">
            {batch.item.name} · {batch.batchNumber} · {batch.store.name} · {batch.quantity} · {batch.expiryDate ? formatDate(batch.expiryDate) : ""}
          </li>
        ))}
      </AlertList>
      <AlertList title="Maintenance due" empty="No device is due for maintenance in the next 30 days.">
        {equipment.map((device) => (
          <li key={device.id} className={device.maintenanceDue < today ? "text-red-700" : ""}>
            <Link href="/inventory/equipment" className="font-medium text-blue-800">
              {device.serialNumber}
            </Link>
            {` · ${device.item.name} · ${device.store.name} · ${formatDate(device.maintenanceDue)}`}
          </li>
        ))}
      </AlertList>
    </main>
  );
}

function AlertList({ title, empty, children }: { title: string; empty: string; children: ReactNode }) {
  const list = Array.isArray(children) ? children : [children];
  const filled = list.length > 0;
  return (
    <section className="rounded-lg border border-blue-100 bg-white p-4">
      <h2 className="mb-2 font-semibold text-blue-950">{title}</h2>
      {filled ? <ul className="flex flex-col gap-1 text-sm">{children}</ul> : <p className="text-sm text-slate-600">{empty}</p>}
    </section>
  );
}
