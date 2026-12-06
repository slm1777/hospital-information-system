import Link from "next/link";
import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { PharmacyNav } from "../nav";

export default function MarListPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <MarList />
    </Suspense>
  );
}

async function MarList() {
  const user = await requireModule("pharmacy");
  const admissions = await prisma.admission.findMany({
    where: {
      status: "ADMITTED",
      encounter: { orders: { some: { type: "MEDICATION", pharmacyFill: { status: "DISPENSED" } } } },
    },
    include: {
      patient: { select: { fullName: true, mrn: true } },
      bed: { include: { ward: { select: { name: true } } } },
    },
    orderBy: { admittedAt: "asc" },
  });
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "MarDose",
    entityId: "list",
  });

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">Medication administration</h1>
        <p className="text-sm text-slate-600">Inpatients with a dispensed medication. A nurse records each dose.</p>
      </div>
      <PharmacyNav current="mar" />
      {admissions.length === 0 ? (
        <p className="text-sm text-slate-600">No inpatient medication records are open.</p>
      ) : (
        <ul className="flex flex-col gap-2 text-sm">
          {admissions.map((admission) => (
            <li key={admission.id} className="rounded-lg border border-blue-100 bg-white px-4 py-3">
              <Link href={`/pharmacy/mar/${admission.id}`} className="font-medium text-blue-800">
                {admission.patient.fullName}
              </Link>
              <p className="text-slate-600">
                {admission.patient.mrn} · {admission.bed.ward.name} bed {admission.bed.number}
              </p>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
