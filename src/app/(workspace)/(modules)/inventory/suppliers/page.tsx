import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { SupplierForm } from "../forms";
import { InventoryNav } from "../nav";

export default function SuppliersPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Suppliers />
    </Suspense>
  );
}

async function Suppliers() {
  const user = await requireModule("inventory");
  const suppliers = await prisma.supplier.findMany({
    include: { _count: { select: { items: true, purchaseOrders: true } } },
    orderBy: { name: "asc" },
  });
  await logAction({ userId: user.id, action: "VIEW", entity: "Supplier", entityId: "list" });

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">Suppliers</h1>
      </div>
      <InventoryNav current="suppliers" />
      <ul className="flex flex-col gap-2 text-sm">
        {suppliers.map((supplier) => (
          <li key={supplier.id} className="rounded-lg border border-blue-100 bg-white px-4 py-3">
            <p className="font-medium text-blue-950">{supplier.name}</p>
            <p className="text-slate-600">
              {supplier._count.items} items · {supplier._count.purchaseOrders} purchase orders
              {supplier.email ? ` · ${supplier.email}` : ""}
            </p>
          </li>
        ))}
      </ul>
      <section className="rounded-lg border border-blue-100 bg-white p-4">
        <h2 className="mb-3 font-semibold text-blue-950">New supplier</h2>
        <SupplierForm />
      </section>
    </main>
  );
}
