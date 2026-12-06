"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { admitAction, dischargeAction } from "./actions";

const fieldClassName =
  "w-full rounded-lg border border-blue-100 bg-white px-3 py-2 text-sm outline-none focus-visible:border-blue-500 focus-visible:ring-3 focus-visible:ring-blue-200";

export function AdmitForm({
  patientId,
  doctorId,
  beds,
}: {
  patientId: string;
  doctorId: string;
  beds: { id: string; label: string }[];
}) {
  const [state, action, pending] = useActionState(admitAction, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="patientId" value={patientId} />
      <input type="hidden" name="doctorId" value={doctorId} />
      <label className="flex flex-col gap-1.5 text-sm">
        Admission diagnosis
        <textarea className={fieldClassName} name="diagnosis" required rows={3} maxLength={400} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Available bed
        <select className={`${fieldClassName} h-9`} name="bedId" required defaultValue="">
          <option value="">Choose a bed</option>
          {beds.map((bed) => (
            <option key={bed.id} value={bed.id}>
              {bed.label}
            </option>
          ))}
        </select>
      </label>
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      <div>
        <Button type="submit" disabled={pending || beds.length === 0}>
          {pending ? "Admitting…" : "Admit patient"}
        </Button>
      </div>
    </form>
  );
}

export function DischargeForm({ admissionId, warning }: { admissionId: string; warning?: string }) {
  const [state, action, pending] = useActionState(dischargeAction, {});
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="admissionId" value={admissionId} />
      {warning ? <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">{warning}</p> : null}
      <Field label="Discharge diagnosis" name="dischargeDiagnosis" />
      <Field label="Treatment given" name="treatmentGiven" />
      <Field label="Discharge medications" name="dischargeMedications" />
      <Field label="Follow-up" name="followUp" />
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Discharging…" : "Discharge"}
        </Button>
      </div>
    </form>
  );
}

function Field({ label, name }: { label: string; name: string }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      {label}
      <textarea className={fieldClassName} name={name} required rows={3} maxLength={1000} />
    </label>
  );
}
