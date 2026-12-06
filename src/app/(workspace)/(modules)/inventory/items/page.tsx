import Link from "next/link";
import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { todayStamp } from "../dates";
import { ItemForm } from "../forms";
import { categoryLabels } from "../labels";
import { InventoryNav } from "../nav";

export default function ItemsPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Items />
    </Suspense>
  );
}

async function Items() {
  const user = await requireModule("inventory");
  const today = todayStamp();
  const [items, suppliers, drugs, tests] = await Promise.all([
    prisma.inventoryItem.findMany({
      include: { supplier: { select: { name: true } }, batches: { select: { quantity: true, expiryDate: true } } },
      orderBy: [{ category: "asc" }, { name: "asc" }],
    }),
    prisma.supplier.findMany({ orderBy: { name: "asc" } }),
    prisma.formularyDrug.findMany({ where: { inventoryItem: null }, orderBy: { genericName: "asc" } }),
    prisma.labTest.findMany({ where: { reagent: null }, orderBy: { name: "asc" } }),
  ]);
  await logAction({ userId: user.id, action: "VIEW", entity: "InventoryItem", entityId: "list" });

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">Item master</h1>
        <p className="text-sm text-slate-600">Medicines, consumables, devices, and lab reagents. On hand counts usable stock only.</p>
      </div>
      <InventoryNav current="items" />
      <div className="overflow-x-auto rounded-lg border border-blue-100 bg-white">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-blue-50 text-blue-950">
            <tr>
              {["Name", "Category", "Unit", "Reorder", "Supplier", "On hand"].map((header) => (
                <th key={header} className="px-3 py-2 font-medium">
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const onHand = item.batches.reduce((sum, batch) => {
                if (batch.quantity <= 0 || (batch.expiryDate && batch.expiryDate < today)) {
                  return sum;
                }
                return sum + batch.quantity;
              }, 0);
              return (
                <tr key={item.id} className="border-t border-blue-50">
                  <td className="px-3 py-2">
                    <Link href={`/inventory/items/${item.id}`} className="font-medium text-blue-800">
                      {item.name}
                    </Link>
                  </td>
                  <td className="px-3 py-2">{categoryLabels[item.category]}</td>
                  <td className="px-3 py-2">{item.unit}</td>
                  <td className="px-3 py-2">{item.reorderLevel}</td>
                  <td className="px-3 py-2">{item.supplier.name}</td>
                  <td className={`px-3 py-2 ${onHand < item.reorderLevel ? "font-semibold text-red-700" : ""}`}>{onHand}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <section className="rounded-lg border border-blue-100 bg-white p-4">
        <h2 className="mb-3 font-semibold text-blue-950">New item</h2>
        <ItemForm
          suppliers={suppliers.map((supplier) => ({ id: supplier.id, label: supplier.name }))}
          drugs={drugs.map((drug) => ({ id: drug.id, label: `${drug.genericName} ${drug.strength} ${drug.form}` }))}
          tests={tests.map((test) => ({ id: test.id, label: `${test.name} (${test.code})` }))}
        />
      </section>
    </main>
  );
}
