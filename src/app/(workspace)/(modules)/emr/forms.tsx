"use client";

import { useActionState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  addDiagnosis,
  saveAllergy,
  saveHistory,
  saveImmunization,
  saveMedication,
  saveProblem,
  updateEncounterNote,
  updateVitals,
} from "./actions";
import {
  allergySeverities,
  allergySeverityLabels,
  allergyTypeLabels,
  allergyTypes,
  encounterTypeLabels,
  encounterTypes,
  medicationRoutes,
  medicationStatusLabels,
  medicationStatuses,
  problemStatusLabels,
  problemStatuses,
  type FormState,
} from "./schema";

const fieldClassName =
  "h-9 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none focus-visible:border-blue-500 focus-visible:ring-3 focus-visible:ring-blue-200";

const emptyState: FormState = {};

export function EncounterVisitForm({
  action,
  patientId,
  encounterId,
  doctors,
  visitDate = "",
  type = "OUTPATIENT",
  doctorId = "",
  submitLabel,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  patientId: string;
  encounterId?: string;
  doctors: { id: string; name: string }[];
  visitDate?: string;
  type?: (typeof encounterTypes)[number];
  doctorId?: string;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, emptyState);
  return (
    <form action={formAction} className="grid gap-3 sm:grid-cols-3">
      <input type="hidden" name="patientId" value={patientId} />
      {encounterId ? <input type="hidden" name="encounterId" value={encounterId} /> : null}
      <Field label="Visit date" name="visitDate" type="date" defaultValue={visitDate} error={state.fieldErrors?.visitDate} required />
      <Select label="Type" name="type" defaultValue={type} error={state.fieldErrors?.type}>
        {encounterTypes.map((item) => (
          <option key={item} value={item}>
            {encounterTypeLabels[item]}
          </option>
        ))}
      </Select>
      <Select label="Doctor" name="doctorId" defaultValue={doctorId} error={state.fieldErrors?.doctorId} required>
        <option value="">Choose a doctor</option>
        {doctors.map((doctor) => (
          <option key={doctor.id} value={doctor.id}>
            {doctor.name}
          </option>
        ))}
      </Select>
      <FormError error={state.error} />
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}

export function EncounterNoteForm({
  patientId,
  encounterId,
  chiefComplaint,
  historyOfPresentIllness,
  examination,
  assessment,
  plan,
}: {
  patientId: string;
  encounterId: string;
  chiefComplaint: string;
  historyOfPresentIllness: string;
  examination: string;
  assessment: string;
  plan: string;
}) {
  const [state, formAction, pending] = useActionState(updateEncounterNote, emptyState);
  return (
    <form action={formAction} className="grid gap-3">
      <input type="hidden" name="patientId" value={patientId} />
      <input type="hidden" name="encounterId" value={encounterId} />
      <TextArea label="Chief complaint" name="chiefComplaint" defaultValue={chiefComplaint} error={state.fieldErrors?.chiefComplaint} />
      <TextArea label="History of present illness" name="historyOfPresentIllness" defaultValue={historyOfPresentIllness} error={state.fieldErrors?.historyOfPresentIllness} />
      <TextArea label="Examination" name="examination" defaultValue={examination} error={state.fieldErrors?.examination} />
      <TextArea label="Assessment" name="assessment" defaultValue={assessment} error={state.fieldErrors?.assessment} />
      <TextArea label="Plan" name="plan" defaultValue={plan} error={state.fieldErrors?.plan} />
      <FormError error={state.error} />
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save clinical note"}
        </Button>
      </div>
    </form>
  );
}

export function VitalsForm({
  patientId,
  encounterId,
  temperature,
  heartRate,
  respiratoryRate,
  bloodPressure,
  oxygenSaturation,
  weightKg,
  heightCm,
}: {
  patientId: string;
  encounterId: string;
  temperature: string;
  heartRate: string;
  respiratoryRate: string;
  bloodPressure: string;
  oxygenSaturation: string;
  weightKg: string;
  heightCm: string;
}) {
  const [state, formAction, pending] = useActionState(updateVitals, emptyState);
  return (
    <form action={formAction} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="patientId" value={patientId} />
      <input type="hidden" name="encounterId" value={encounterId} />
      <Field label="Temperature (°C)" name="temperature" defaultValue={temperature} error={state.fieldErrors?.temperature} />
      <Field label="Heart rate" name="heartRate" defaultValue={heartRate} error={state.fieldErrors?.heartRate} />
      <Field label="Respiratory rate" name="respiratoryRate" defaultValue={respiratoryRate} error={state.fieldErrors?.respiratoryRate} />
      <Field label="Blood pressure" name="bloodPressure" defaultValue={bloodPressure} error={state.fieldErrors?.bloodPressure} placeholder="120/80" />
      <Field label="SpO2 (%)" name="oxygenSaturation" defaultValue={oxygenSaturation} error={state.fieldErrors?.oxygenSaturation} />
      <Field label="Weight (kg)" name="weightKg" defaultValue={weightKg} error={state.fieldErrors?.weightKg} />
      <Field label="Height (cm)" name="heightCm" defaultValue={heightCm} error={state.fieldErrors?.heightCm} />
      <p className="text-sm text-slate-600 sm:col-span-2">Body mass index is calculated from weight and height when these are saved.</p>
      <FormError error={state.error} />
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save vital signs"}
        </Button>
      </div>
    </form>
  );
}

export function AddDiagnosisForm({
  patientId,
  encounterId,
  code,
  description,
}: {
  patientId: string;
  encounterId: string;
  code: string;
  description: string;
}) {
  const [state, formAction, pending] = useActionState(addDiagnosis, emptyState);
  return (
    <form action={formAction} className="flex flex-wrap items-center justify-between gap-2 border-t border-blue-50 py-2">
      <input type="hidden" name="patientId" value={patientId} />
      <input type="hidden" name="encounterId" value={encounterId} />
      <input type="hidden" name="code" value={code} />
      <p className="text-sm">
        <span className="font-medium text-blue-900">{code}</span> {description}
      </p>
      <Button type="submit" disabled={pending}>
        {pending ? "Adding…" : "Add"}
      </Button>
      {state.error ? <span className="w-full text-sm text-destructive">{state.error}</span> : null}
    </form>
  );
}

export function MedicationForm({ patientId }: { patientId: string }) {
  const [state, formAction, pending] = useActionState(saveMedication, emptyState);
  return (
    <form action={formAction} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="patientId" value={patientId} />
      <Field label="Drug" name="drug" error={state.fieldErrors?.drug} required />
      <Field label="Dose" name="dose" error={state.fieldErrors?.dose} required />
      <Select label="Route" name="route" defaultValue="Oral" error={state.fieldErrors?.route}>
        {medicationRoutes.map((route) => (
          <option key={route} value={route}>
            {route}
          </option>
        ))}
      </Select>
      <Field label="Frequency" name="frequency" error={state.fieldErrors?.frequency} required />
      <Field label="Start date" name="startDate" type="date" error={state.fieldErrors?.startDate} required />
      <Field label="Stop date" name="stopDate" type="date" error={state.fieldErrors?.stopDate} />
      <Select label="Status" name="status" defaultValue="ACTIVE" error={state.fieldErrors?.status}>
        {medicationStatuses.map((status) => (
          <option key={status} value={status}>
            {medicationStatusLabels[status]}
          </option>
        ))}
      </Select>
      <FormError error={state.error} />
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Add medication"}
        </Button>
      </div>
    </form>
  );
}

export function AllergyForm({ patientId }: { patientId: string }) {
  const [state, formAction, pending] = useActionState(saveAllergy, emptyState);
  return (
    <form action={formAction} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="patientId" value={patientId} />
      <Field label="Allergen" name="allergen" error={state.fieldErrors?.allergen} required />
      <Select label="Type" name="type" defaultValue="DRUG" error={state.fieldErrors?.type}>
        {allergyTypes.map((type) => (
          <option key={type} value={type}>
            {allergyTypeLabels[type]}
          </option>
        ))}
      </Select>
      <Field label="Reaction" name="reaction" error={state.fieldErrors?.reaction} required />
      <Select label="Severity" name="severity" defaultValue="MILD" error={state.fieldErrors?.severity}>
        {allergySeverities.map((severity) => (
          <option key={severity} value={severity}>
            {allergySeverityLabels[severity]}
          </option>
        ))}
      </Select>
      <FormError error={state.error} />
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Add allergy"}
        </Button>
      </div>
    </form>
  );
}

export function ImmunizationForm({ patientId }: { patientId: string }) {
  const [state, formAction, pending] = useActionState(saveImmunization, emptyState);
  return (
    <form action={formAction} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="patientId" value={patientId} />
      <Field label="Vaccine" name="vaccine" error={state.fieldErrors?.vaccine} required />
      <Field label="Date" name="date" type="date" error={state.fieldErrors?.date} required />
      <Field label="Dose number" name="doseNumber" error={state.fieldErrors?.doseNumber} required />
      <Field label="Lot" name="lot" error={state.fieldErrors?.lot} />
      <FormError error={state.error} />
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Add immunization"}
        </Button>
      </div>
    </form>
  );
}

export function HistoryForm({
  patientId,
  medical,
  surgical,
  family,
  social,
}: {
  patientId: string;
  medical: string;
  surgical: string;
  family: string;
  social: string;
}) {
  const [state, formAction, pending] = useActionState(saveHistory, emptyState);
  return (
    <form action={formAction} className="grid gap-3">
      <input type="hidden" name="patientId" value={patientId} />
      <TextArea label="Medical history" name="medical" defaultValue={medical} error={state.fieldErrors?.medical} />
      <TextArea label="Surgical history" name="surgical" defaultValue={surgical} error={state.fieldErrors?.surgical} />
      <TextArea label="Family history" name="family" defaultValue={family} error={state.fieldErrors?.family} />
      <TextArea label="Social history" name="social" defaultValue={social} error={state.fieldErrors?.social} />
      <FormError error={state.error} />
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save history"}
        </Button>
      </div>
    </form>
  );
}

export function ProblemForm({ patientId }: { patientId: string }) {
  const [state, formAction, pending] = useActionState(saveProblem, emptyState);
  return (
    <form action={formAction} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="patientId" value={patientId} />
      <Field label="Problem" name="name" error={state.fieldErrors?.name} required />
      <Select label="Status" name="status" defaultValue="ACTIVE" error={state.fieldErrors?.status}>
        {problemStatuses.map((status) => (
          <option key={status} value={status}>
            {problemStatusLabels[status]}
          </option>
        ))}
      </Select>
      <FormError error={state.error} />
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Add problem"}
        </Button>
      </div>
    </form>
  );
}

function Field({
  label,
  name,
  type = "text",
  defaultValue = "",
  error,
  required = false,
  placeholder,
}: {
  label: string;
  name: string;
  type?: string;
  defaultValue?: string;
  error?: string;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      {label}
      <input
        className={fieldClassName}
        name={name}
        type={type}
        defaultValue={defaultValue}
        required={required}
        placeholder={placeholder}
      />
      {error ? <span className="text-destructive">{error}</span> : null}
    </label>
  );
}

function Select({
  label,
  name,
  defaultValue,
  error,
  required = false,
  children,
}: {
  label: string;
  name: string;
  defaultValue: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      {label}
      <select className={fieldClassName} name={name} defaultValue={defaultValue} required={required}>
        {children}
      </select>
      {error ? <span className="text-destructive">{error}</span> : null}
    </label>
  );
}

function TextArea({
  label,
  name,
  defaultValue,
  error,
}: {
  label: string;
  name: string;
  defaultValue: string;
  error?: string;
}) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      {label}
      <textarea
        className="min-h-24 w-full rounded-lg border border-blue-100 bg-white px-3 py-2 text-sm outline-none focus-visible:border-blue-500 focus-visible:ring-3 focus-visible:ring-blue-200"
        name={name}
        defaultValue={defaultValue}
      />
      {error ? <span className="text-destructive">{error}</span> : null}
    </label>
  );
}

function FormError({ error }: { error?: string }) {
  if (!error || error === "Check the highlighted fields.") {
    return null;
  }
  return <p className="text-sm text-destructive sm:col-span-2">{error}</p>;
}
