import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { formatLocal } from "../dates";
import { movementLabels } from "../labels";
import { InventoryNav } from "../nav";

export default function MovementsPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Movements />
    </Suspense>
  );
}

async function Movements() {
  const user = await requireModule("inventory");
  const movements = await prisma.stockMovement.findMany({
    include: {
      item: { select: { name: true, unit: true } },
      store: { select: { name: true } },
      batch: { select: { batchNumber: true } },
      department: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 80,
  });
  await logAction({ userId: user.id, action: "VIEW", entity: "StockMovement", entityId: "list" });

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">Stock history</h1>
        <p className="text-sm text-slate-600">Goods received, issues, transfers, and adjustments, including pharmacy dispensing and lab reagent use.</p>
      </div>
      <InventoryNav current="movements" />
      {movements.length === 0 ? (
        <p className="text-sm text-slate-600">No stock movements yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-blue-100 bg-white">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-blue-50 text-blue-950">
              <tr>
                {["When", "Type", "Item", "Store", "Batch", "Quantity"].map((header) => (
                  <th key={header} className="px-3 py-2 font-medium">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {movements.map((movement) => (
                <tr key={movement.id} className="border-t border-blue-50">
                  <td className="px-3 py-2">{formatLocal(movement.createdAt)}</td>
                  <td className="px-3 py-2">
                    {movementLabels[movement.type]}
                    {movement.side === "OUT" ? " out" : movement.side === "IN" ? " in" : ""}
                    {movement.department ? ` · ${movement.department.name}` : ""}
                    {movement.referenceType === "pharmacy_dispense" ? " · pharmacy" : ""}
                    {movement.referenceType === "lab_result" ? " · laboratory" : ""}
                  </td>
                  <td className="px-3 py-2">{movement.item.name}</td>
                  <td className="px-3 py-2">{movement.store.name}</td>
                  <td className="px-3 py-2">{movement.batch.batchNumber}</td>
                  <td className="px-3 py-2">
                    {movement.quantity} {movement.item.unit}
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
