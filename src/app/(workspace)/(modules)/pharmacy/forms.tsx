"use client";

import { useActionState } from "react";
import { severityLabels } from "@/lib/cdss/labels";
import type { CdssAlertView } from "@/lib/cdss/types";
import { dispenseOrderAction, rejectOrderAction, verifyOrderAction, type VerifyState } from "./actions";

const fieldClassName =
  "h-9 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none focus-visible:border-blue-500 focus-visible:ring-3 focus-visible:ring-blue-200";

export function VerifyForm({ orderId, alerts }: { orderId: string; alerts: CdssAlertView[] }) {
  const [state, action, pending] = useActionState(verifyOrderAction, {} as VerifyState);
  const shown = state.alerts ?? alerts;
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="orderId" value={orderId} />
      {shown.map((alert) => (
        <fieldset key={alert.key} className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm">
          <input type="hidden" name="overrideKey" value={alert.key} />
          <legend className="font-semibold text-blue-950">
            {severityLabels[alert.severity]} · {alert.name}
          </legend>
          <p className="mt-2 whitespace-pre-wrap">{alert.message}</p>
          <p className="mt-1 text-slate-700">{alert.suggestedAction}</p>
          <label className="mt-2 flex flex-col gap-1">
            Reason for overriding this alert
            <textarea name="overrideReason" required minLength={3} maxLength={500} rows={2} className="w-full rounded-lg border border-blue-100 bg-white px-3 py-2 text-sm" />
          </label>
        </fieldset>
      ))}
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      <div>
        <button type="submit" disabled={pending} className="rounded-lg bg-blue-800 px-3 py-2 text-sm font-medium text-white disabled:opacity-60">
          {pending ? "Verifying…" : "Verify order"}
        </button>
      </div>
    </form>
  );
}

export function DispenseForm({ orderId, stock }: { orderId: string; stock: number }) {
  const [state, action, pending] = useActionState(dispenseOrderAction, {});
  return (
    <form action={action} className="grid max-w-xs gap-3">
      <input type="hidden" name="orderId" value={orderId} />
      <label className="flex flex-col gap-1.5 text-sm">
        Quantity
        <input className={fieldClassName} name="quantity" type="number" min={1} max={1000} required defaultValue={1} />
      </label>
      <p className="text-sm text-slate-600">{stock} usable in the pharmacy store. The earliest expiry is dispensed first.</p>
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      <div>
        <button type="submit" disabled={pending} className="rounded-lg bg-blue-800 px-3 py-2 text-sm font-medium text-white disabled:opacity-60">
          {pending ? "Dispensing…" : "Dispense"}
        </button>
      </div>
    </form>
  );
}

export function RejectForm({ orderId }: { orderId: string }) {
  const [state, action, pending] = useActionState(rejectOrderAction, {});
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="orderId" value={orderId} />
      <label className="flex flex-col gap-1.5 text-sm">
        Reason for rejection
        <textarea name="reason" required minLength={3} maxLength={500} rows={2} className="w-full rounded-lg border border-blue-100 bg-white px-3 py-2 text-sm" />
      </label>
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      <div>
        <button type="submit" disabled={pending} className="text-sm font-medium text-blue-800">
          {pending ? "Rejecting…" : "Reject order"}
        </button>
      </div>
    </form>
  );
}
