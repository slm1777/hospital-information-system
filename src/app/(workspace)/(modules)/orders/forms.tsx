"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { OrderAlertDialog } from "../cdss/popup";
import { placeOrderAction, type OrderFormState } from "./actions";
import { medicationFrequencies } from "../pharmacy/schedule";
import { medicationRoutes, orderPriorityLabels } from "./labels";
import { orderPriorities } from "./schema";

const fieldClassName =
  "h-9 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none focus-visible:border-blue-500 focus-visible:ring-3 focus-visible:ring-blue-200";

export function LabOrderForm({
  patientId,
  encounterId,
  tests,
}: {
  patientId: string;
  encounterId: string;
  tests: { id: string; label: string }[];
}) {
  const [state, action, pending] = useActionState(placeOrderAction, {});
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="type" value="LAB" />
      <input type="hidden" name="patientId" value={patientId} />
      <input type="hidden" name="encounterId" value={encounterId} />
      <Select label="Lab test" name="labTestId" options={tests} />
      <Priority />
      <Notes />
      <OrderFeedback state={state} pending={pending} />
      <div>
        <Button type="submit" disabled={pending || tests.length === 0}>
          {pending ? "Ordering…" : "Order lab test"}
        </Button>
      </div>
    </form>
  );
}

export function RadiologyOrderForm({
  patientId,
  encounterId,
  exams,
}: {
  patientId: string;
  encounterId: string;
  exams: { id: string; label: string }[];
}) {
  const [state, action, pending] = useActionState(placeOrderAction, {});
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="type" value="RADIOLOGY" />
      <input type="hidden" name="patientId" value={patientId} />
      <input type="hidden" name="encounterId" value={encounterId} />
      <Select label="Radiology exam" name="radiologyExamId" options={exams} />
      <Priority />
      <Notes />
      <OrderFeedback state={state} pending={pending} />
      <div>
        <Button type="submit" disabled={pending || exams.length === 0}>
          {pending ? "Ordering…" : "Order radiology exam"}
        </Button>
      </div>
    </form>
  );
}

export function MedicationOrderForm({
  patientId,
  encounterId,
  drugs,
}: {
  patientId: string;
  encounterId: string;
  drugs: { id: string; label: string }[];
}) {
  const [state, action, pending] = useActionState(placeOrderAction, {});
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="type" value="MEDICATION" />
      <input type="hidden" name="patientId" value={patientId} />
      <input type="hidden" name="encounterId" value={encounterId} />
      <Select label="Medicine" name="formularyDrugId" options={drugs} />
      <Text label="Dose" name="dose" />
      <label className="flex flex-col gap-1.5 text-sm">
        Route
        <select className={fieldClassName} name="route" required defaultValue="Oral">
          {medicationRoutes.map((route) => (
            <option key={route} value={route}>
              {route}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Frequency
        <select className={fieldClassName} name="frequency" required defaultValue="Once daily">
          {medicationFrequencies.map((frequency) => (
            <option key={frequency} value={frequency}>
              {frequency}
            </option>
          ))}
        </select>
      </label>
      <div className="sm:col-span-2">
        <Priority />
      </div>
      <div className="sm:col-span-2">
        <Notes />
      </div>
      <div className="sm:col-span-2">
        <OrderFeedback state={state} pending={pending} />
      </div>
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Ordering…" : "Order medication"}
        </Button>
      </div>
    </form>
  );
}

function OrderFeedback({ state, pending }: { state: OrderFormState; pending: boolean }) {
  return (
    <>
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      {state.alerts && state.alerts.length > 0 ? <OrderAlertDialog alerts={state.alerts} pending={pending} /> : null}
    </>
  );
}

function Select({ label, name, options }: { label: string; name: string; options: { id: string; label: string }[] }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      {label}
      <select className={fieldClassName} name={name} required defaultValue="">
        <option value="">Choose</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function Text({ label, name }: { label: string; name: string }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      {label}
      <input className={fieldClassName} name={name} required maxLength={120} />
    </label>
  );
}

function Priority() {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      Priority
      <select className={fieldClassName} name="priority" defaultValue="ROUTINE">
        {orderPriorities.map((priority) => (
          <option key={priority} value={priority}>
            {orderPriorityLabels[priority]}
          </option>
        ))}
      </select>
    </label>
  );
}

function Notes() {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      Clinical notes
      <textarea
        className="w-full rounded-lg border border-blue-100 bg-white px-3 py-2 text-sm outline-none focus-visible:border-blue-500 focus-visible:ring-3 focus-visible:ring-blue-200"
        name="clinicalNotes"
        rows={2}
        maxLength={1000}
      />
    </label>
  );
}
