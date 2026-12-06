import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { formatWhen, money } from "./time";

export async function PatientCharges({ patientId, viewerId }: { patientId: string; viewerId: string }) {
  const charges = await prisma.charge.findMany({
    where: { fill: { order: { patientId } } },
    include: { fill: { include: { drug: { select: { genericName: true, strength: true } }, order: { select: { id: true } } } } },
    orderBy: { createdAt: "desc" },
  });
  await logAction({
    userId: viewerId,
    action: "VIEW",
    entity: "Charge",
    entityId: patientId,
    details: { scope: "patient" },
  });
  if (charges.length === 0) {
    return <p className="rounded-lg border border-blue-100 bg-white p-4 text-sm text-slate-600">No charges yet.</p>;
  }
  return (
    <section className="rounded-lg border border-blue-100 bg-white p-4">
      <h2 className="mb-3 text-lg font-semibold text-blue-950">Charges</h2>
      <ul className="flex flex-col gap-2 text-sm">
        {charges.map((charge) => (
          <li key={charge.id}>
            {charge.fill.drug.genericName} {charge.fill.drug.strength} · {money(charge.amount)} · {formatWhen(charge.createdAt)}
          </li>
        ))}
      </ul>
    </section>
  );
}
