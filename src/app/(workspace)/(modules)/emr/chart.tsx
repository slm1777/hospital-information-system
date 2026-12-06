import Link from "next/link";
import type { ReactNode } from "react";
import { logAction } from "@/lib/audit";
import type { AppRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { DecisionSupport } from "../cdss/support";
import { ReleasedLabResults } from "../laboratory/results";
import { DeliveredImagingReports } from "../radiology/imaging";
import { formatDateOnly } from "../patients/schema";
import { canMaintainChart } from "./access";
import {
  createEncounter,
  removeAllergy,
  removeImmunization,
  removeMedication,
  removeProblem,
  setMedicationStatus,
  setProblemStatus,
} from "./actions";
import { AllergyForm, EncounterVisitForm, HistoryForm, ImmunizationForm, MedicationForm, ProblemForm } from "./forms";
import { RecordExchange } from "./exchange";
import { EmrHeader } from "./header";
import { RevisionList } from "./revisions";
import { RecordTimeline } from "./timeline";
import {
  allergySeverityLabels,
  allergyTypeLabels,
  encounterTypeLabels,
  medicationStatusLabels,
  problemStatusLabels,
} from "./schema";

export async function EmrChart({
  patientId,
  role,
  viewerId,
}: {
  patientId: string;
  role: AppRole;
  viewerId: string;
}) {
  const patient = await prisma.patient.findUnique({
    where: { id: patientId },
    include: {
      allergies: { where: { deletedAt: null }, orderBy: { allergen: "asc" } },
      problems: { where: { deletedAt: null }, orderBy: { name: "asc" } },
      medications: { where: { deletedAt: null }, orderBy: { startDate: "desc" } },
      immunizations: { where: { deletedAt: null }, orderBy: { date: "desc" } },
      history: true,
      encounters: {
        orderBy: { visitDate: "desc" },
        include: { doctor: { select: { name: true } } },
      },
    },
  });
  if (!patient) {
    return null;
  }

  const doctors = canMaintainChart(role)
    ? await prisma.user.findMany({
        where: { role: "DOCTOR", active: true },
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      })
    : [];

  await logAction({
    userId: viewerId,
    patientId: patient.id,
    action: "VIEW",
    entity: "EmrChart",
    entityId: patient.id,
  });

  const canEdit = canMaintainChart(role);
  const activeProblems = patient.problems.filter((problem) => problem.status === "ACTIVE");

  return (
    <div className="flex flex-col gap-6">
      <EmrHeader patient={patient} allergies={patient.allergies} problems={activeProblems} />
      <RecordTimeline patientId={patient.id} />
      <RecordExchange patientId={patient.id} consent={patient.sharingConsent} canEdit={canEdit} />
      <DecisionSupport patientId={patient.id} viewerId={viewerId} />

      <Section id="encounters" title="Encounters">
        {canEdit ? (
          <EncounterVisitForm action={createEncounter} patientId={patient.id} doctors={doctors} submitLabel="Open encounter" />
        ) : null}
        {patient.encounters.length === 0 ? (
          <Empty>No encounters yet.</Empty>
        ) : (
          <Table
            headers={["Date", "Type", "Doctor", "Chief complaint"]}
            rows={patient.encounters.map((encounter) => [
              <Link key={encounter.id} href={`/patients/${patient.id}/emr/encounters/${encounter.id}`} className="font-medium text-blue-800">
                {formatDateOnly(encounter.visitDate)}
              </Link>,
              encounterTypeLabels[encounter.type],
              encounter.doctor.name,
              encounter.chiefComplaint || "—",
            ])}
          />
        )}
      </Section>

      <Section id="medications" title="Medications">
        {patient.medications.length === 0 ? (
          <Empty>No medications recorded.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="bg-blue-50 text-blue-950">
                <tr>
                  {["Drug", "Dose", "Route", "Frequency", "Start", "Stop", "Status", ""].map((header) => (
                    <th key={header || "actions"} className="px-3 py-2 font-medium">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {patient.medications.map((medication) => (
                  <tr key={medication.id} className="border-t border-blue-50">
                    <td className="px-3 py-2">{medication.drug}</td>
                    <td className="px-3 py-2">{medication.dose}</td>
                    <td className="px-3 py-2">{medication.route}</td>
                    <td className="px-3 py-2">{medication.frequency}</td>
                    <td className="px-3 py-2">{formatDateOnly(medication.startDate)}</td>
                    <td className="px-3 py-2">{medication.stopDate ? formatDateOnly(medication.stopDate) : "—"}</td>
                    <td className="px-3 py-2">{medicationStatusLabels[medication.status]}</td>
                    <td className="px-3 py-2">
                      {canEdit ? (
                        <div className="flex gap-3">
                          <StatusForm
                            action={setMedicationStatus}
                            patientId={patient.id}
                            name="medicationId"
                            id={medication.id}
                            status={medication.status === "ACTIVE" ? "STOPPED" : "ACTIVE"}
                            label={medication.status === "ACTIVE" ? "Stop" : "Restart"}
                          />
                          <RemoveForm action={removeMedication} patientId={patient.id} name="medicationId" id={medication.id} />
                        </div>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {canEdit ? <MedicationForm patientId={patient.id} /> : null}
      </Section>

      <Section id="allergies" title="Allergies">
        {patient.allergies.length === 0 ? (
          <Empty>No allergies recorded.</Empty>
        ) : (
          <ul className="flex flex-col gap-2">
            {patient.allergies.map((allergy) => (
              <li key={allergy.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span>
                  <span className="font-semibold text-red-700">{allergy.allergen}</span>
                  {" · "}
                  {allergyTypeLabels[allergy.type]} · {allergy.reaction} · {allergySeverityLabels[allergy.severity]}
                </span>
                {canEdit ? <RemoveForm action={removeAllergy} patientId={patient.id} name="allergyId" id={allergy.id} /> : null}
              </li>
            ))}
          </ul>
        )}
        {canEdit ? <AllergyForm patientId={patient.id} /> : null}
      </Section>

      <Section id="immunizations" title="Immunizations">
        {patient.immunizations.length === 0 ? (
          <Empty>No immunizations recorded.</Empty>
        ) : (
          <Table
            headers={["Vaccine", "Date", "Dose", "Lot", ""]}
            rows={patient.immunizations.map((immunization) => [
              immunization.vaccine,
              formatDateOnly(immunization.date),
              String(immunization.doseNumber),
              immunization.lot || "—",
              canEdit ? (
                <RemoveForm
                  key={immunization.id}
                  action={removeImmunization}
                  patientId={patient.id}
                  name="immunizationId"
                  id={immunization.id}
                />
              ) : (
                ""
              ),
            ])}
          />
        )}
        {canEdit ? <ImmunizationForm patientId={patient.id} /> : null}
      </Section>

      <Section id="history" title="History">
        {canEdit ? (
          <HistoryForm
            patientId={patient.id}
            medical={patient.history?.medical ?? ""}
            surgical={patient.history?.surgical ?? ""}
            family={patient.history?.family ?? ""}
            social={patient.history?.social ?? ""}
          />
        ) : (
          <dl className="grid gap-3 text-sm">
            <HistoryItem label="Medical" value={patient.history?.medical ?? ""} />
            <HistoryItem label="Surgical" value={patient.history?.surgical ?? ""} />
            <HistoryItem label="Family" value={patient.history?.family ?? ""} />
            <HistoryItem label="Social" value={patient.history?.social ?? ""} />
          </dl>
        )}
      </Section>

      <Section id="problems" title="Problem list">
        {patient.problems.length === 0 ? (
          <Empty>No problems recorded.</Empty>
        ) : (
          <ul className="flex flex-col gap-2 text-sm">
            {patient.problems.map((problem) => (
              <li key={problem.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  {problem.name} · {problemStatusLabels[problem.status]}
                </span>
                {canEdit ? (
                  <span className="flex gap-3">
                    <StatusForm
                      action={setProblemStatus}
                      patientId={patient.id}
                      name="problemId"
                      id={problem.id}
                      status={problem.status === "ACTIVE" ? "RESOLVED" : "ACTIVE"}
                      label={problem.status === "ACTIVE" ? "Mark resolved" : "Mark active"}
                    />
                    <RemoveForm action={removeProblem} patientId={patient.id} name="problemId" id={problem.id} />
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {canEdit ? <ProblemForm patientId={patient.id} /> : null}
      </Section>

      <Section id="results" title="Lab results">
        <ReleasedLabResults patientId={patient.id} viewerId={viewerId} />
      </Section>

      <Section id="imaging" title="Imaging">
        <DeliveredImagingReports patientId={patient.id} viewerId={viewerId} role={role} />
      </Section>
      <RevisionList patientId={patient.id} encounterId="" />
    </div>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="flex flex-col gap-3 rounded-lg border border-blue-100 bg-white p-4">
      <h3 className="text-lg font-semibold text-blue-950">{title}</h3>
      {children}
    </section>
  );
}

function Empty({ children }: { children: string }) {
  return <p className="text-sm text-slate-600">{children}</p>;
}

function HistoryItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium tracking-wide text-slate-500 uppercase">{label}</dt>
      <dd className="mt-1 whitespace-pre-wrap">{value || "—"}</dd>
    </div>
  );
}

function Table({ headers, rows }: { headers: string[]; rows: ReactNode[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <thead className="bg-blue-50 text-blue-950">
          <tr>
            {headers.map((header) => (
              <th key={header || "actions"} className="px-3 py-2 font-medium">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index} className="border-t border-blue-50">
              {row.map((cell, cellIndex) => (
                <td key={cellIndex} className="px-3 py-2">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RemoveForm({
  action,
  patientId,
  name,
  id,
}: {
  action: (formData: FormData) => Promise<void>;
  patientId: string;
  name: string;
  id: string;
}) {
  return (
    <form action={action}>
      <input type="hidden" name="patientId" value={patientId} />
      <input type="hidden" name={name} value={id} />
      <button type="submit" className="text-sm text-blue-800">
        Remove
      </button>
    </form>
  );
}

function StatusForm({
  action,
  patientId,
  name,
  id,
  status,
  label,
}: {
  action: (formData: FormData) => Promise<void>;
  patientId: string;
  name: string;
  id: string;
  status: string;
  label: string;
}) {
  return (
    <form action={action}>
      <input type="hidden" name="patientId" value={patientId} />
      <input type="hidden" name={name} value={id} />
      <input type="hidden" name="status" value={status} />
      <button type="submit" className="text-sm text-blue-800">
        {label}
      </button>
    </form>
  );
}
