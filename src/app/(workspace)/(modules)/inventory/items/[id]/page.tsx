import { notFound } from "next/navigation";
import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { formatDate, money } from "../../dates";
import { AdjustForm, IssueForm, ItemUpdateForm, ReceiveForm, TransferForm } from "../../forms";
import { categoryLabels } from "../../labels";
import { InventoryNav } from "../../nav";

export default function ItemPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Item params={params} />
    </Suspense>
  );
}

async function Item({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireModule("inventory");
  const { id } = await params;
  const item = await prisma.inventoryItem.findUnique({
    where: { id },
    include: {
      supplier: { select: { id: true, name: true } },
      batches: { include: { store: { select: { name: true } } }, orderBy: [{ expiryDate: "asc" }, { batchNumber: "asc" }] },
    },
  });
  if (!item) {
    notFound();
  }
  const [stores, departments, suppliers] = await Promise.all([
    prisma.store.findMany({ orderBy: { name: "asc" } }),
    prisma.department.findMany({ orderBy: { name: "asc" } }),
    prisma.supplier.findMany({ orderBy: { name: "asc" } }),
  ]);
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "InventoryItem",
    entityId: item.id,
    details: { category: item.category },
  });
  const storeOptions = stores.map((store) => ({ id: store.id, label: store.name }));
  const departmentOptions = departments.map((department) => ({ id: department.id, label: department.name }));

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <InventoryNav current="items" />
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">{item.name}</h1>
        <p className="text-sm text-slate-600">
          {categoryLabels[item.category]} · {item.unit} · {item.supplier.name}
          {item.category === "LAB_REAGENT" ? ` · ${item.useQuantity} per test` : ""}
        </p>
      </div>
      <section className="overflow-x-auto rounded-lg border border-blue-100 bg-white">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-blue-50 text-blue-950">
            <tr>
              {["Store", "Batch", "Expiry", "Quantity", "Unit cost"].map((header) => (
                <th key={header} className="px-3 py-2 font-medium">
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {item.batches.length === 0 ? (
              <tr>
                <td className="px-3 py-3 text-slate-600" colSpan={5}>
                  No batches yet.
                </td>
              </tr>
            ) : (
              item.batches.map((batch) => (
                <tr key={batch.id} className="border-t border-blue-50">
                  <td className="px-3 py-2">{batch.store.name}</td>
                  <td className="px-3 py-2">{batch.batchNumber}</td>
                  <td className="px-3 py-2">{batch.expiryDate ? formatDate(batch.expiryDate) : "None"}</td>
                  <td className="px-3 py-2">{batch.quantity}</td>
                  <td className="px-3 py-2">{money(batch.unitCost)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>
      <section className="rounded-lg border border-blue-100 bg-white p-4">
        <h2 className="mb-3 font-semibold text-blue-950">Reorder and supplier</h2>
        <ItemUpdateForm
          itemId={item.id}
          reorderLevel={item.reorderLevel}
          supplierId={item.supplier.id}
          suppliers={suppliers.map((supplier) => ({ id: supplier.id, label: supplier.name }))}
        />
      </section>
      <section className="rounded-lg border border-blue-100 bg-white p-4">
        <h2 className="mb-3 font-semibold text-blue-950">Goods received</h2>
        <ReceiveForm itemId={item.id} stores={storeOptions} />
      </section>
      <section className="rounded-lg border border-blue-100 bg-white p-4">
        <h2 className="mb-3 font-semibold text-blue-950">Issue to department</h2>
        <IssueForm itemId={item.id} stores={storeOptions} departments={departmentOptions} />
      </section>
      <section className="rounded-lg border border-blue-100 bg-white p-4">
        <h2 className="mb-3 font-semibold text-blue-950">Transfer</h2>
        <TransferForm itemId={item.id} stores={storeOptions} />
      </section>
      <section className="rounded-lg border border-blue-100 bg-white p-4">
        <h2 className="mb-3 font-semibold text-blue-950">Adjustment</h2>
        <AdjustForm
          itemId={item.id}
          batches={item.batches.map((batch) => ({
            id: batch.id,
            label: `${batch.store.name} · ${batch.batchNumber} · ${batch.quantity}`,
          }))}
        />
      </section>
    </main>
  );
}
