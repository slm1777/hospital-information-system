import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { canAccessModule } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { canRecordAdministration } from "../../access";
import { recordDoseAction } from "../../actions";
import { PharmacyNav } from "../../nav";
import { doseState } from "../../schedule";
import { formatLocalInput, formatWhen } from "../../time";

export default function MarPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Administration params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Administration({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await requireModule("pharmacy");
  const { id } = await params;
  const error = (await searchParams).error;
  const admission = await prisma.admission.findUnique({
    where: { id },
    include: {
      patient: { select: { fullName: true, mrn: true } },
      bed: { include: { ward: { select: { name: true } } } },
    },
  });
  if (!admission) {
    notFound();
  }
  const now = new Date();
  const doses = await prisma.marDose.findMany({
    where: { order: { encounterId: admission.encounterId } },
    include: {
      order: { select: { medicationName: true, dose: true, route: true, frequency: true, formularyDrug: { select: { strength: true } } } },
      givenBy: { select: { name: true } },
    },
    orderBy: { scheduledAt: "asc" },
  });
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "MarDose",
    entityId: admission.id,
    details: { patientId: admission.patientId },
  });
  const record = canRecordAdministration(user.role);

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <PharmacyNav current="mar" />
      <div>
        <p className="text-sm font-medium text-blue-800">{admission.patient.mrn}</p>
        <h1 className="text-2xl font-semibold text-blue-950">{admission.patient.fullName}</h1>
        <p className="text-sm text-slate-600">
          {admission.bed.ward.name} bed {admission.bed.number}
        </p>
        {canAccessModule(user.role, "admissions") ? (
          <p className="text-sm">
            <Link href={`/admissions/${admission.id}`} className="text-blue-800">
              Open admission
            </Link>
          </p>
        ) : null}
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {doses.length === 0 ? (
        <p className="text-sm text-slate-600">No doses are scheduled. They appear after a pharmacist dispenses an inpatient order.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-blue-100 bg-white">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-blue-50 text-blue-950">
              <tr>
                {["Medicine", "Scheduled", "State", "Given", ""].map((header) => (
                  <th key={header || "action"} className="px-3 py-2 font-medium">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {doses.map((dose) => {
                const state = doseState(dose.scheduledAt, dose.givenAt, now);
                return (
                  <tr key={dose.id} className="border-t border-blue-50 align-top">
                    <td className="px-3 py-2">
                      {dose.order.medicationName}
                      {dose.order.formularyDrug ? ` ${dose.order.formularyDrug.strength}` : ""} · {dose.order.dose} · {dose.order.route}
                    </td>
                    <td className="px-3 py-2">{formatWhen(dose.scheduledAt)}</td>
                    <td className={`px-3 py-2 ${state === "Missed" ? "font-semibold text-red-700" : ""}`}>{state}</td>
                    <td className="px-3 py-2">
                      {dose.givenAt ? `${formatWhen(dose.givenAt)} · ${dose.givenBy?.name ?? ""}` : "—"}
                    </td>
                    <td className="px-3 py-2">
                      {record && !dose.givenAt ? (
                        <form action={recordDoseAction} className="flex flex-col gap-2">
                          <input type="hidden" name="admissionId" value={admission.id} />
                          <input type="hidden" name="doseId" value={dose.id} />
                          <input
                            type="datetime-local"
                            name="givenAt"
                            required
                            defaultValue={formatLocalInput(now)}
                            aria-label={`Time ${dose.order.medicationName} was given`}
                            className="h-9 rounded-lg border border-blue-100 px-2 text-sm"
                          />
                          <button type="submit" className="text-left font-medium text-blue-800">
                            Record dose
                          </button>
                        </form>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
