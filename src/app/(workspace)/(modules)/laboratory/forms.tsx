"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { saveResultAction } from "./actions";

const fieldClassName =
  "h-9 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none focus-visible:border-blue-500 focus-visible:ring-3 focus-visible:ring-blue-200";

export function ResultForm({
  orderId,
  unit,
  value = "",
  comment = "",
}: {
  orderId: string;
  unit: string;
  value?: string;
  comment?: string;
}) {
  const [state, action, pending] = useActionState(saveResultAction, {});
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="orderId" value={orderId} />
      <label className="flex flex-col gap-1.5 text-sm">
        Value
        <input className={fieldClassName} name="value" type="number" step="any" required defaultValue={value} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Unit
        <input className={fieldClassName} name="unit" required maxLength={40} defaultValue={unit} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm sm:col-span-2">
        Technician comment
        <textarea
          className="w-full rounded-lg border border-blue-100 bg-white px-3 py-2 text-sm outline-none focus-visible:border-blue-500 focus-visible:ring-3 focus-visible:ring-blue-200"
          name="comment"
          rows={2}
          maxLength={500}
          defaultValue={comment}
        />
      </label>
      {state.error ? <p className="text-sm text-destructive sm:col-span-2">{state.error}</p> : null}
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save result"}
        </Button>
      </div>
    </form>
  );
}

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="rounded-lg bg-blue-700 px-3 py-2 text-sm font-medium text-white print:hidden"
    >
      Print label
    </button>
  );
}
