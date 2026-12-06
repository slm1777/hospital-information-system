"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import {
  bloodGroupLabels,
  bloodGroupValues,
  sexLabels,
  sexValues,
  type PatientFieldValues,
} from "./schema";
import { type PatientFormState } from "./actions";

const fieldClassName =
  "h-9 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none focus-visible:border-blue-500 focus-visible:ring-3 focus-visible:ring-blue-200";

export function PatientForm({
  action,
  initial,
  patientId,
  submitLabel,
}: {
  action: (state: PatientFormState, formData: FormData) => Promise<PatientFormState>;
  initial?: PatientFieldValues;
  patientId?: string;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, {
    values: initial ?? {
      nationalId: "",
      fullName: "",
      dateOfBirth: "",
      sex: "FEMALE",
      phone: "",
      address: "",
      governorate: "",
      city: "",
      district: "",
      emergencyContactName: "",
      emergencyContactPhone: "",
      insuranceProvider: "",
      policyNumber: "",
      bloodGroup: "",
    },
  });

  return (
    <form action={formAction} className="grid gap-4 rounded-lg border border-blue-100 bg-white p-4 sm:grid-cols-2">
      {patientId ? <input type="hidden" name="patientId" value={patientId} /> : null}
      <Field label="National ID" name="nationalId" value={state.values.nationalId} error={state.fieldErrors?.nationalId} required />
      <Field label="Full name" name="fullName" value={state.values.fullName} error={state.fieldErrors?.fullName} required />
      <Field label="Date of birth" name="dateOfBirth" type="date" value={state.values.dateOfBirth} error={state.fieldErrors?.dateOfBirth} required />
      <label className="flex flex-col gap-1.5 text-sm">
        Sex
        <select className={fieldClassName} name="sex" defaultValue={state.values.sex} required>
          {sexValues.map((sex) => (
            <option key={sex} value={sex}>
              {sexLabels[sex]}
            </option>
          ))}
        </select>
      </label>
      <Field label="Phone" name="phone" value={state.values.phone} error={state.fieldErrors?.phone} required />
      <label className="flex flex-col gap-1.5 text-sm">
        Blood group
        <select className={fieldClassName} name="bloodGroup" defaultValue={state.values.bloodGroup}>
          <option value="">Not recorded</option>
          {bloodGroupValues.map((group) => (
            <option key={group} value={group}>
              {bloodGroupLabels[group]}
            </option>
          ))}
        </select>
      </label>
      <Field label="Address" name="address" value={state.values.address} className="sm:col-span-2" />
      <Field label="Governorate" name="governorate" value={state.values.governorate} />
      <Field label="City" name="city" value={state.values.city} />
      <Field label="District" name="district" value={state.values.district} />
      <Field label="Emergency contact" name="emergencyContactName" value={state.values.emergencyContactName} />
      <Field label="Emergency phone" name="emergencyContactPhone" value={state.values.emergencyContactPhone} />
      <Field label="Insurance provider" name="insuranceProvider" value={state.values.insuranceProvider} />
      <Field label="Policy number" name="policyNumber" value={state.values.policyNumber} />

      {state.duplicates && state.duplicates.length > 0 ? (
        <div className="sm:col-span-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm" role="alert">
          <p className="font-medium text-amber-950">{state.error}</p>
          <ul className="mt-2 flex flex-col gap-1">
            {state.duplicates.map((match) => (
              <li key={match.id}>
                <Link href={`/patients/${match.id}`} className="font-medium text-blue-800">
                  {match.mrn} · {match.fullName}
                </Link>
                <span className="text-slate-600"> — {match.reason}</span>
              </li>
            ))}
          </ul>
          <label className="mt-3 flex items-center gap-2">
            <input type="checkbox" name="confirmDuplicate" value="yes" required />
            Save this record anyway
          </label>
        </div>
      ) : state.error ? (
        <p className="sm:col-span-2 text-sm text-destructive">{state.error}</p>
      ) : null}

      <div className="sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}

function Field({
  label,
  name,
  value,
  error,
  type = "text",
  required = false,
  className = "",
}: {
  label: string;
  name: keyof PatientFieldValues;
  value: string;
  error?: string;
  type?: string;
  required?: boolean;
  className?: string;
}) {
  return (
    <label className={`flex flex-col gap-1.5 text-sm ${className}`}>
      {label}
      <input
        className={fieldClassName}
        name={name}
        type={type}
        defaultValue={value}
        required={required}
      />
      {error ? <span className="text-destructive">{error}</span> : null}
    </label>
  );
}
