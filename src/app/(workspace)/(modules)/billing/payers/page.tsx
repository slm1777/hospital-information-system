import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { requireModule } from "@/lib/session";
import { PayerForm } from "../forms";
import { BillingFrame } from "../nav";
import { listPayers } from "../records";

export default function PayersPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Payers />
    </Suspense>
  );
}

async function Payers() {
  const user = await requireModule("billing");
  const payers = await listPayers();
  await logAction({ userId: user.id, action: "VIEW", entity: "Payer", entityId: "list" });
  return (
    <BillingFrame current="payers">
      <h1 className="text-2xl font-semibold text-blue-950">Payers</h1>
      {payers.length === 0 ? (
        <p className="text-sm text-slate-600">No payers yet.</p>
      ) : (
        <ul className="flex flex-col gap-2 rounded-lg border border-blue-100 bg-white p-4 text-sm">
          {payers.map((payer) => (
            <li key={payer.id}>
              {payer.name} · {payer.coveragePercent}%
            </li>
          ))}
        </ul>
      )}
      <PayerForm />
    </BillingFrame>
  );
}
