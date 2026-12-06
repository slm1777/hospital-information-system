import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { PharmacyNav } from "../nav";
import { money } from "../time";

export default function FormularyPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Formulary />
    </Suspense>
  );
}

async function Formulary() {
  const user = await requireModule("pharmacy");
  const drugs = await prisma.formularyDrug.findMany({
    orderBy: [{ genericName: "asc" }, { strength: "asc" }],
  });
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "FormularyDrug",
    entityId: "list",
  });

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">Drug formulary</h1>
        <p className="text-sm text-slate-600">Stock is reduced when a pharmacist dispenses. Inventory will take over this count later.</p>
      </div>
      <PharmacyNav current="formulary" />
      <div className="overflow-x-auto rounded-lg border border-blue-100 bg-white">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-blue-50 text-blue-950">
            <tr>
              {["Generic", "Brand", "Class", "Form", "Strength", "Unit price", "Stock"].map((header) => (
                <th key={header} className="px-3 py-2 font-medium">
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {drugs.map((drug) => (
              <tr key={drug.id} className="border-t border-blue-50">
                <td className="px-3 py-2 font-medium text-blue-950">{drug.genericName}</td>
                <td className="px-3 py-2">{drug.brand}</td>
                <td className="px-3 py-2">{drug.drugClass}</td>
                <td className="px-3 py-2">{drug.form}</td>
                <td className="px-3 py-2">{drug.strength}</td>
                <td className="px-3 py-2">{money(drug.unitPrice)}</td>
                <td className="px-3 py-2">{drug.stock}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
