"use client";

import { useState } from "react";
import { severityLabels } from "@/lib/cdss/labels";
import type { CdssAlertView } from "@/lib/cdss/types";

const tone: Record<CdssAlertView["severity"], string> = {
  critical: "border-red-300 bg-red-50",
  warning: "border-amber-300 bg-amber-50",
  info: "border-blue-200 bg-blue-50",
};

export function OrderAlertDialog({ alerts, pending }: { alerts: CdssAlertView[]; pending: boolean }) {
  const signature = alerts.map((alert) => alert.key).join("|");
  const [open, setOpen] = useState(true);
  const [seen, setSeen] = useState(signature);
  if (seen !== signature) {
    setSeen(signature);
    setOpen(true);
  }

  if (!open || alerts.length === 0) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" role="dialog" aria-modal="true" aria-labelledby="cdss-order-title">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-lg bg-white p-4 shadow-lg">
        <h2 id="cdss-order-title" className="text-lg font-semibold text-blue-950">
          Decision support
        </h2>
        <p className="mt-1 text-sm text-slate-600">A reason is required before this order can be placed.</p>
        <div className="mt-3 flex flex-col gap-3">
          {alerts.map((alert) => (
            <fieldset key={alert.key} className={`rounded-md border p-3 text-sm ${tone[alert.severity]}`}>
              <input type="hidden" name="overrideKey" value={alert.key} />
              <legend className="font-semibold text-blue-950">
                {severityLabels[alert.severity]} · {alert.name}
              </legend>
              <p className="mt-2 whitespace-pre-wrap">{alert.message}</p>
              <p className="mt-1 text-slate-700">{alert.suggestedAction}</p>
              <label className="mt-2 flex flex-col gap-1">
                Reason for overriding this alert
                <textarea
                  name="overrideReason"
                  required
                  minLength={3}
                  maxLength={500}
                  rows={2}
                  className="w-full rounded-lg border border-blue-100 bg-white px-3 py-2 text-sm outline-none focus-visible:border-blue-500 focus-visible:ring-3 focus-visible:ring-blue-200"
                />
              </label>
            </fieldset>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="submit" disabled={pending} className="rounded-lg bg-blue-800 px-3 py-2 text-sm font-medium text-white disabled:opacity-60">
            {pending ? "Ordering…" : "Override and place the order"}
          </button>
          <button type="button" className="rounded-lg border border-blue-200 bg-white px-3 py-2 text-sm font-medium text-blue-900" onClick={() => setOpen(false)}>
            Change the order
          </button>
        </div>
      </div>
    </div>
  );
}

export function AlertNotice({
  title,
  message,
  action,
}: {
  title: string;
  message: string;
  action: string;
}) {
  const [open, setOpen] = useState(true);
  if (!open) {
    return null;
  }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" role="dialog" aria-modal="true" aria-labelledby="cdss-notice-title">
      <div className="w-full max-w-lg rounded-lg bg-white p-4 shadow-lg">
        <h2 id="cdss-notice-title" className="text-lg font-semibold text-blue-950">
          {title}
        </h2>
        <p className="mt-2 text-sm whitespace-pre-wrap">{message}</p>
        <p className="mt-2 text-sm text-slate-700">{action}</p>
        <button type="button" className="mt-4 rounded-lg bg-blue-800 px-3 py-2 text-sm font-medium text-white" onClick={() => setOpen(false)}>
          Close
        </button>
      </div>
    </div>
  );
}
