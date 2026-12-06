import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { logAction } from "@/lib/audit";
import { canAccessModule } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { previewAdmissionBalance } from "../../billing/post";
import { canDischarge, canTransfer } from "../access";
import { transferAction } from "../actions";
import { DischargeForm } from "../forms";
import { admissionStatusLabels, bedTypeLabels, type AdmissionStatusName, type BedTypeName } from "../labels";
import { AdmissionNav } from "../nav";
import { formatWhen } from "../time";

export default function AdmissionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; warning?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <AdmissionRecord params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function AdmissionRecord({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; warning?: string }>;
}) {
  const user = await requireModule("admissions");
  const { id } = await params;
  const query = await searchParams;
  const error = query.error;
  const warning = query.warning;
  const admission = await prisma.admission.findUnique({
    where: { id },
    include: {
      patient: { select: { id: true, fullName: true, mrn: true } },
      doctor: { select: { name: true } },
      bed: { include: { ward: { select: { name: true } } } },
      stays: {
        orderBy: { startedAt: "asc" },
        include: { bed: { include: { ward: { select: { name: true } } } } },
      },
    },
  });
  if (!admission) {
    notFound();
  }
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "Admission",
    entityId: admission.id,
    details: { patientId: admission.patientId },
  });
  const openBeds =
    admission.status === "ADMITTED"
      ? await prisma.bed.findMany({
          where: { status: "AVAILABLE" },
          orderBy: [{ ward: { name: "asc" } }, { number: "asc" }],
          include: { ward: { select: { name: true } } },
        })
      : [];
  const unpaidBalance =
    admission.status === "ADMITTED" && canDischarge(user.role) ? await previewAdmissionBalance(admission.id) : 0;
  const unpaidWarning =
    unpaidBalance > 0.009 ? `Unpaid balance ${unpaidBalance.toFixed(2)}. Discharge can continue.` : undefined;

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div>
        <p className="text-sm font-medium text-blue-800">{admission.patient.mrn}</p>
        <h1 className="text-2xl font-semibold text-blue-950">{admission.patient.fullName}</h1>
        <p className="text-sm text-slate-600">
          {admissionStatusLabels[admission.status as AdmissionStatusName]} · {admission.doctor.name} ·{" "}
          {admission.bed.ward.name} bed {admission.bed.number}
        </p>
      </div>
      <AdmissionNav current="" />
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {warning ? <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">{warning}</p> : null}
      <section className="rounded-lg border border-blue-100 bg-white p-4 text-sm">
        <h2 className="mb-2 font-semibold text-blue-950">Admission</h2>
        <p>Diagnosis: {admission.diagnosis}</p>
        <p>Admitted: {formatWhen(admission.admittedAt)}</p>
        {admission.dischargedAt ? <p>Discharged: {formatWhen(admission.dischargedAt)}</p> : null}
        <p className="mt-2 flex flex-wrap gap-4">
          <Link href={`/patients/${admission.patient.id}/emr/encounters/${admission.encounterId}`} className="font-medium text-blue-800">
            Open inpatient encounter
          </Link>
          <Link href={`/journey/admissions/${admission.id}`} className="font-medium text-blue-800">
            Patient journey
          </Link>
          {canAccessModule(user.role, "pharmacy") ? (
            <Link href={`/pharmacy/mar/${admission.id}`} className="font-medium text-blue-800">
              Medication record
            </Link>
          ) : null}
        </p>
      </section>

      <section className="overflow-x-auto rounded-lg border border-blue-100 bg-white">
        <h2 className="px-4 pt-4 font-semibold text-blue-950">Bed history</h2>
        <table className="w-full border-collapse text-left text-sm">
          <thead className="text-blue-950">
            <tr>
              {["Ward", "Bed", "Type", "From", "To"].map((header) => (
                <th key={header} className="px-4 py-2 font-medium">
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {admission.stays.map((stay) => (
              <tr key={stay.id} className="border-t border-blue-50">
                <td className="px-4 py-2">{stay.bed.ward.name}</td>
                <td className="px-4 py-2">{stay.bed.number}</td>
                <td className="px-4 py-2">{bedTypeLabels[stay.bed.type as BedTypeName]}</td>
                <td className="px-4 py-2">{formatWhen(stay.startedAt)}</td>
                <td className="px-4 py-2">{stay.endedAt ? formatWhen(stay.endedAt) : "Current"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {admission.status === "ADMITTED" && canTransfer(user.role) ? (
        <section className="rounded-lg border border-blue-100 bg-white p-4">
          <h2 className="mb-3 font-semibold text-blue-950">Transfer</h2>
          {openBeds.length === 0 ? (
            <p className="text-sm text-slate-600">No other bed is available.</p>
          ) : (
            <form action={transferAction} className="flex flex-wrap items-end gap-2">
              <input type="hidden" name="admissionId" value={admission.id} />
              <label className="flex min-w-64 flex-1 flex-col gap-1.5 text-sm">
                Available bed
                <select className="h-9 rounded-lg border border-blue-100 bg-white px-3 text-sm" name="bedId" required defaultValue="">
                  <option value="">Choose a bed</option>
                  {openBeds.map((bed) => (
                    <option key={bed.id} value={bed.id}>
                      {bed.ward.name} · Bed {bed.number} · {bedTypeLabels[bed.type as BedTypeName]}
                    </option>
                  ))}
                </select>
              </label>
              <button type="submit" className="h-9 rounded-lg bg-blue-700 px-3 text-sm font-medium text-white">
                Transfer
              </button>
            </form>
          )}
        </section>
      ) : null}

      {admission.status === "ADMITTED" && canDischarge(user.role) ? (
        <section className="rounded-lg border border-blue-100 bg-white p-4">
          <h2 className="mb-3 font-semibold text-blue-950">Discharge summary</h2>
          <p className="mb-3 text-sm text-slate-600">The bed moves to cleaning. A nurse marks it available.</p>
          <DischargeForm admissionId={admission.id} warning={unpaidWarning} />
        </section>
      ) : null}

      {admission.status === "DISCHARGED" ? (
        <section className="rounded-lg border border-blue-100 bg-white p-4 text-sm">
          <h2 className="mb-2 font-semibold text-blue-950">Discharge summary</h2>
          <p>Diagnosis: {admission.dischargeDiagnosis}</p>
          <p className="mt-2">Treatment: {admission.treatmentGiven}</p>
          <p className="mt-2">Medications: {admission.dischargeMedications}</p>
          <p className="mt-2">Follow-up: {admission.followUp}</p>
        </section>
      ) : null}
    </main>
  );
}
