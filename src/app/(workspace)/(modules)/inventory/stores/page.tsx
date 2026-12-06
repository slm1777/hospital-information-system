import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { todayStamp } from "../dates";
import { StoreForm } from "../forms";
import { storeKindLabels } from "../labels";
import { InventoryNav } from "../nav";

export default function StoresPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Stores />
    </Suspense>
  );
}

async function Stores() {
  const user = await requireModule("inventory");
  const today = todayStamp();
  const stores = await prisma.store.findMany({
    include: { batches: { select: { quantity: true, expiryDate: true } } },
    orderBy: { name: "asc" },
  });
  await logAction({ userId: user.id, action: "VIEW", entity: "Store", entityId: "list" });

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">Stores</h1>
        <p className="text-sm text-slate-600">Main store, pharmacy, ward stores, and the laboratory. Usable quantity skips expired batches.</p>
      </div>
      <InventoryNav current="stores" />
      <ul className="flex flex-col gap-2 text-sm">
        {stores.map((store) => {
          const usable = store.batches.reduce((sum, batch) => {
            if (batch.quantity <= 0 || (batch.expiryDate && batch.expiryDate < today)) {
              return sum;
            }
            return sum + batch.quantity;
          }, 0);
          return (
            <li key={store.id} className="rounded-lg border border-blue-100 bg-white px-4 py-3">
              <p className="font-medium text-blue-950">{store.name}</p>
              <p className="text-slate-600">
                {storeKindLabels[store.kind]} · {usable} usable units
              </p>
            </li>
          );
        })}
      </ul>
      <section className="rounded-lg border border-blue-100 bg-white p-4">
        <h2 className="mb-3 font-semibold text-blue-950">New store</h2>
        <StoreForm />
      </section>
    </main>
  );
}
