"use client";

import { useActionState } from "react";
import { importBundleAction } from "./fhir/actions";
import type { ImportState } from "./fhir/state";

const fieldClassName =
  "h-9 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none focus-visible:border-blue-500 focus-visible:ring-3 focus-visible:ring-blue-200";

export function ImportForm({ patientId }: { patientId: string }) {
  const [state, action, pending] = useActionState(importBundleAction, {} as ImportState);
  const toAdd = state.rows?.filter((row) => !row.stored).length ?? 0;
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="patientId" value={patientId} />
      <label className="flex flex-col gap-1.5 text-sm">
        Source facility
        <input className={fieldClassName} name="facilityName" maxLength={80} required />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        FHIR bundle
        <input className="text-sm" name="bundle" type="file" accept="application/json,.json" required />
      </label>
      <div className="flex flex-wrap gap-3">
        <button type="submit" name="intent" value="preview" disabled={pending} className="h-9 rounded-lg border border-blue-200 bg-white px-3 text-sm font-medium text-blue-900">
          {pending ? "Reading…" : "Preview"}
        </button>
        {toAdd > 0 ? (
          <button type="submit" name="intent" value="save" disabled={pending} className="h-9 rounded-lg bg-blue-700 px-3 text-sm font-medium text-white">
            Save imported records
          </button>
        ) : null}
      </div>
      {state.error ? <p className="text-sm text-red-700">{state.error}</p> : null}
      {state.saved !== undefined ? (
        <p className="text-sm text-slate-700">
          Saved {state.saved}. Already stored {state.skipped ?? 0}.
        </p>
      ) : null}
      {state.rows && state.rows.length > 0 ? (
        <ul className="flex flex-col gap-2 text-sm">
          {state.rows.map((row) => (
            <li key={`${row.resourceType}-${row.externalId}`}>
              <span className="font-medium">{row.resourceType}</span>
              {row.date ? ` · ${row.date}` : ""} · {row.summary} · {row.stored ? "Already stored" : "Will add"}
            </li>
          ))}
        </ul>
      ) : null}
    </form>
  );
}
