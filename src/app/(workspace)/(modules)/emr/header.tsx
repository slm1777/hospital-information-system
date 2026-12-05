import { sexLabels } from "../patients/schema";
import { ageLabel } from "./format";

export function EmrHeader({
  patient,
  allergies,
  problems,
}: {
  patient: { fullName: string; mrn: string; sex: "FEMALE" | "MALE" | "UNKNOWN"; dateOfBirth: Date };
  allergies: { id: string; allergen: string }[];
  problems: { id: string; name: string }[];
}) {
  return (
    <section className="rounded-lg border border-blue-200 bg-blue-50 p-4" aria-label="Patient summary">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-semibold text-blue-950">{patient.fullName}</h2>
        <p className="text-sm font-medium text-blue-900">{patient.mrn}</p>
      </div>
      <p className="mt-1 text-sm text-slate-700">
        {ageLabel(patient.dateOfBirth)} · {sexLabels[patient.sex]}
      </p>
      <p className="mt-3 text-sm">
        <span className="font-medium text-slate-600">Allergies: </span>
        {allergies.length === 0 ? (
          <span>None recorded</span>
        ) : (
          <span className="font-semibold text-red-700">{allergies.map((allergy) => allergy.allergen).join(", ")}</span>
        )}
      </p>
      <p className="mt-1 text-sm">
        <span className="font-medium text-slate-600">Active problems: </span>
        {problems.length === 0 ? <span>None recorded</span> : <span>{problems.map((problem) => problem.name).join(", ")}</span>}
      </p>
    </section>
  );
}
