import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { requireChartAccess } from "@/lib/break-glass";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { canMaintainChart, canWriteClinicalNote, canWriteVitals } from "@/app/(workspace)/(modules)/emr/access";
import { removeDiagnosis, updateEncounterVisit } from "@/app/(workspace)/(modules)/emr/actions";
import { AddDiagnosisForm, EncounterNoteForm, EncounterVisitForm, VitalsForm } from "@/app/(workspace)/(modules)/emr/forms";
import { formatBmi } from "@/app/(workspace)/(modules)/emr/format";
import { EmrHeader } from "@/app/(workspace)/(modules)/emr/header";
import { RevisionList } from "@/app/(workspace)/(modules)/emr/revisions";
import { DecisionSupport } from "@/app/(workspace)/(modules)/cdss/support";
import { EncounterOrders } from "@/app/(workspace)/(modules)/orders/encounter-orders";
import { formatDateOnly } from "../../../../schema";

export default function EncounterPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; encounterId: string }>;
  searchParams: Promise<{ q?: string; error?: string; cdss?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <EncounterRecord params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function EncounterRecord({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; encounterId: string }>;
  searchParams: Promise<{ q?: string; error?: string; cdss?: string }>;
}) {
  const user = await requireModule("emr");
  const { id, encounterId } = await params;
  const queryParams = await searchParams;
  const patient = await prisma.patient.findUnique({ where: { id }, select: { id: true } });
  if (!patient) {
    notFound();
  }
  await requireChartAccess(user, patient.id, `/patients/${patient.id}/emr/encounters/${encounterId}`);
  const query = queryParams.q?.trim() ?? "";
  const encounter = await prisma.encounter.findFirst({
    where: { id: encounterId, patientId: id },
    include: {
      patient: {
        include: {
          allergies: { where: { deletedAt: null }, orderBy: { allergen: "asc" } },
          problems: { where: { status: "ACTIVE", deletedAt: null }, orderBy: { name: "asc" } },
        },
      },
      doctor: { select: { id: true, name: true, active: true } },
      diagnoses: { where: { deletedAt: null }, include: { icd10: true }, orderBy: { code: "asc" } },
    },
  });
  if (!encounter) {
    notFound();
  }

  const doctors = await prisma.user.findMany({
    where: {
      role: "DOCTOR",
      OR: [{ active: true }, { id: encounter.doctorId }],
    },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
  const codes =
    canWriteClinicalNote(user.role) && query.length >= 2
      ? await prisma.icd10Code.findMany({
          where: {
            OR: [{ code: { contains: query } }, { description: { contains: query } }],
          },
          orderBy: { code: "asc" },
          take: 20,
        })
      : [];

  await logAction({
    userId: user.id,
    patientId: encounter.patientId,
    action: "VIEW",
    entity: "Encounter",
    entityId: encounter.id,
    details: { patientId: encounter.patientId },
  });

  const canEditVisit = canMaintainChart(user.role);
  const canEditNote = canWriteClinicalNote(user.role);
  const canEditVitals = canWriteVitals(user.role);

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <Link href={`/patients/${encounter.patientId}?tab=emr`} className="text-sm text-blue-800">
        Back to chart
      </Link>
      <EmrHeader
        patient={encounter.patient}
        allergies={encounter.patient.allergies}
        problems={encounter.patient.problems}
      />
      <DecisionSupport
        patientId={encounter.patientId}
        viewerId={user.id}
        encounterId={encounter.id}
        focusCodes={encounter.diagnoses.map((diagnosis) => diagnosis.code)}
        announceEws={queryParams.cdss === "ews"}
      />
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">Encounter</h1>
        <p className="text-sm text-slate-600">{formatDateOnly(encounter.visitDate)}</p>
      </div>

      <section className="rounded-lg border border-blue-100 bg-white p-4">
        <h2 className="mb-3 text-lg font-semibold text-blue-950">Visit</h2>
        {canEditVisit ? (
          <EncounterVisitForm
            action={updateEncounterVisit}
            patientId={encounter.patientId}
            encounterId={encounter.id}
            doctors={doctors}
            visitDate={formatDateOnly(encounter.visitDate)}
            type={encounter.type}
            doctorId={encounter.doctorId}
            submitLabel="Save visit"
          />
        ) : (
          <p className="text-sm">
            {formatDateOnly(encounter.visitDate)} · {encounter.type} · {encounter.doctor.name}
          </p>
        )}
      </section>

      <section className="rounded-lg border border-blue-100 bg-white p-4">
        <h2 className="mb-3 text-lg font-semibold text-blue-950">Clinical note</h2>
        {canEditNote ? (
          <EncounterNoteForm
            patientId={encounter.patientId}
            encounterId={encounter.id}
            chiefComplaint={encounter.chiefComplaint}
            historyOfPresentIllness={encounter.historyOfPresentIllness}
            examination={encounter.examination}
            assessment={encounter.assessment}
            plan={encounter.plan}
          />
        ) : (
          <dl className="grid gap-3 text-sm">
            <Note label="Chief complaint" value={encounter.chiefComplaint} />
            <Note label="History of present illness" value={encounter.historyOfPresentIllness} />
            <Note label="Examination" value={encounter.examination} />
            <Note label="Assessment" value={encounter.assessment} />
            <Note label="Plan" value={encounter.plan} />
          </dl>
        )}
      </section>

      <section className="rounded-lg border border-blue-100 bg-white p-4">
        <h2 className="mb-3 text-lg font-semibold text-blue-950">Vital signs</h2>
        {canEditVitals ? (
          <VitalsForm
            patientId={encounter.patientId}
            encounterId={encounter.id}
            temperature={encounter.temperature?.toString() ?? ""}
            heartRate={encounter.heartRate?.toString() ?? ""}
            respiratoryRate={encounter.respiratoryRate?.toString() ?? ""}
            bloodPressure={encounter.bloodPressure}
            oxygenSaturation={encounter.oxygenSaturation?.toString() ?? ""}
            weightKg={encounter.weightKg?.toString() ?? ""}
            heightCm={encounter.heightCm?.toString() ?? ""}
          />
        ) : (
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <Note label="Temperature (°C)" value={numberText(encounter.temperature)} />
            <Note label="Heart rate" value={numberText(encounter.heartRate)} />
            <Note label="Respiratory rate" value={numberText(encounter.respiratoryRate)} />
            <Note label="Blood pressure" value={encounter.bloodPressure} />
            <Note label="SpO2 (%)" value={numberText(encounter.oxygenSaturation)} />
            <Note label="Weight (kg)" value={numberText(encounter.weightKg)} />
            <Note label="Height (cm)" value={numberText(encounter.heightCm)} />
            <Note label="BMI" value={formatBmi(encounter.bodyMassIndex)} />
          </dl>
        )}
        {canEditVitals && encounter.bodyMassIndex !== null ? (
          <p className="mt-3 text-sm text-slate-700">BMI {formatBmi(encounter.bodyMassIndex)}</p>
        ) : null}
      </section>

      <section className="rounded-lg border border-blue-100 bg-white p-4">
        <h2 className="mb-3 text-lg font-semibold text-blue-950">Diagnoses</h2>
        {encounter.diagnoses.length === 0 ? (
          <p className="text-sm text-slate-600">No diagnoses on this encounter.</p>
        ) : (
          <ul className="mb-4 flex flex-col gap-2 text-sm">
            {encounter.diagnoses.map((diagnosis) => (
              <li key={diagnosis.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  <span className="font-medium text-blue-900">{diagnosis.code}</span> {diagnosis.icd10.description}
                </span>
                {canEditNote ? (
                  <form action={removeDiagnosis}>
                    <input type="hidden" name="patientId" value={encounter.patientId} />
                    <input type="hidden" name="encounterId" value={encounter.id} />
                    <input type="hidden" name="diagnosisId" value={diagnosis.id} />
                    <button type="submit" className="text-blue-800">
                      Remove
                    </button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {canEditNote ? (
          <div className="flex flex-col gap-3">
            <form action={`/patients/${encounter.patientId}/emr/encounters/${encounter.id}`} method="get" className="flex gap-2" role="search">
              <input
                type="search"
                name="q"
                defaultValue={query}
                placeholder="Search ICD-10 code or description"
                aria-label="Search ICD-10 codes"
                className="h-9 min-w-0 flex-1 rounded-lg border border-blue-100 px-3 text-sm outline-none focus:border-blue-500"
              />
              <button type="submit" className="rounded-lg border border-blue-200 bg-white px-3 text-sm font-medium text-blue-900">
                Search
              </button>
            </form>
            {query.length >= 2 && codes.length === 0 ? <p className="text-sm text-slate-600">No matching codes.</p> : null}
            {codes.map((code) => (
              <AddDiagnosisForm
                key={code.code}
                patientId={encounter.patientId}
                encounterId={encounter.id}
                code={code.code}
                description={code.description}
              />
            ))}
          </div>
        ) : null}
      </section>

      <RevisionList patientId={encounter.patientId} encounterId={encounter.id} />
      <EncounterOrders
        patientId={encounter.patientId}
        encounterId={encounter.id}
        dateOfBirth={encounter.patient.dateOfBirth}
        sex={encounter.patient.sex}
        role={user.role}
        viewerId={user.id}
        error={queryParams.error}
      />
    </main>
  );
}

function Note({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium tracking-wide text-slate-500 uppercase">{label}</dt>
      <dd className="mt-1 whitespace-pre-wrap">{value || "—"}</dd>
    </div>
  );
}

function numberText(value: number | null) {
  return value === null ? "" : String(value);
}
