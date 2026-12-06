"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { addPayerAction, claimAction, paymentAction, procedureAction, savePricesAction, termsAction } from "./actions";
import { claimStatusLabels, type ClaimStatusName } from "./labels";

const fieldClassName =
  "w-full rounded-lg border border-blue-100 bg-white px-3 py-2 text-sm outline-none focus-visible:border-blue-500 focus-visible:ring-3 focus-visible:ring-blue-200";

const buttonClassName = "h-9 rounded-lg bg-blue-700 px-3 text-sm font-medium text-white disabled:opacity-50";

export function PriceForm({ groups }: { groups: { label: string; rows: { id: string; name: string; code: string; amount: number }[] }[] }) {
  const [state, action, pending] = useActionState(savePricesAction, {});
  return (
    <form action={action} className="flex flex-col gap-6">
      {groups.map((group) => (
        <section key={group.label} className="rounded-lg border border-blue-100 bg-white p-4">
          <h2 className="mb-3 font-semibold text-blue-950">{group.label}</h2>
          <div className="flex flex-col gap-2">
            {group.rows.map((row) => (
              <label key={row.id} className="grid gap-2 text-sm sm:grid-cols-[1fr_8rem] sm:items-center">
                <span>
                  {row.name} <span className="text-slate-500">{row.code}</span>
                </span>
                <input type="hidden" name="id" value={row.id} />
                <input
                  className={fieldClassName}
                  name={`amount_${row.id}`}
                  type="number"
                  min={0}
                  max={100000}
                  step="0.01"
                  defaultValue={row.amount.toFixed(2)}
                  required
                />
              </label>
            ))}
          </div>
        </section>
      ))}
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save prices"}
        </Button>
      </div>
    </form>
  );
}

export function PayerForm() {
  const [state, action, pending] = useActionState(addPayerAction, {});
  return (
    <form action={action} className="grid gap-3 rounded-lg border border-blue-100 bg-white p-4 sm:grid-cols-[1fr_8rem_auto] sm:items-end">
      <label className="flex flex-col gap-1.5 text-sm">
        Payer
        <input className={fieldClassName} name="name" required maxLength={80} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Coverage %
        <input className={fieldClassName} name="coveragePercent" type="number" min={0} max={100} step={1} required />
      </label>
      <Button type="submit" disabled={pending}>
        {pending ? "Adding…" : "Add payer"}
      </Button>
      {state.error ? <p className="text-sm text-destructive sm:col-span-3">{state.error}</p> : null}
    </form>
  );
}

export function TermsForm({
  invoiceId,
  discount,
  taxPercent,
  payerId,
  payers,
}: {
  invoiceId: string;
  discount: number;
  taxPercent: number;
  payerId: string;
  payers: { id: string; name: string; coveragePercent: number }[];
}) {
  const [state, action, pending] = useActionState(termsAction, {});
  return (
    <form action={action} className="grid gap-3 rounded-lg border border-blue-100 bg-white p-4">
      <h2 className="font-semibold text-blue-950">Discount, tax, and payer</h2>
      <input type="hidden" name="invoiceId" value={invoiceId} />
      <label className="flex flex-col gap-1.5 text-sm">
        Discount
        <input className={fieldClassName} name="discount" type="number" min={0} step="0.01" defaultValue={discount.toFixed(2)} required />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Tax %
        <input className={fieldClassName} name="taxPercent" type="number" min={0} max={100} step="0.01" defaultValue={taxPercent.toFixed(2)} required />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Payer
        <select className={`${fieldClassName} h-9`} name="payerId" defaultValue={payerId}>
          <option value="">No insurance</option>
          {payers.map((payer) => (
            <option key={payer.id} value={payer.id}>
              {payer.name} ({payer.coveragePercent}%)
            </option>
          ))}
        </select>
      </label>
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save invoice"}
        </Button>
      </div>
    </form>
  );
}

export function ProcedureForm({ invoiceId, services }: { invoiceId: string; services: { id: string; name: string; amount: number }[] }) {
  const [state, action, pending] = useActionState(procedureAction, {});
  return (
    <form action={action} className="grid gap-3 rounded-lg border border-blue-100 bg-white p-4 sm:grid-cols-[1fr_6rem_auto] sm:items-end">
      <input type="hidden" name="invoiceId" value={invoiceId} />
      <label className="flex flex-col gap-1.5 text-sm">
        Procedure
        <select className={`${fieldClassName} h-9`} name="serviceId" required defaultValue="">
          <option value="">Choose a procedure</option>
          {services.map((service) => (
            <option key={service.id} value={service.id}>
              {service.name} ({service.amount.toFixed(2)})
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Qty
        <input className={fieldClassName} name="quantity" type="number" min={1} max={100} step={1} defaultValue={1} required />
      </label>
      <Button type="submit" disabled={pending || services.length === 0}>
        {pending ? "Adding…" : "Add"}
      </Button>
      {state.error ? <p className="text-sm text-destructive sm:col-span-3">{state.error}</p> : null}
    </form>
  );
}

export function PaymentForm({ invoiceId }: { invoiceId: string }) {
  const [state, action, pending] = useActionState(paymentAction, {});
  return (
    <form action={action} className="grid gap-3 rounded-lg border border-blue-100 bg-white p-4">
      <h2 className="font-semibold text-blue-950">Payment or refund</h2>
      <input type="hidden" name="invoiceId" value={invoiceId} />
      <label className="flex flex-col gap-1.5 text-sm">
        Amount
        <input className={fieldClassName} name="amount" type="number" min="0.01" max={100000} step="0.01" required />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Method
        <select className={`${fieldClassName} h-9`} name="method" defaultValue="CASH">
          <option value="CASH">Cash</option>
          <option value="CARD">Card</option>
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Kind
        <select className={`${fieldClassName} h-9`} name="kind" defaultValue="PAYMENT">
          <option value="PAYMENT">Payment</option>
          <option value="REFUND">Refund</option>
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Note
        <input className={fieldClassName} name="note" maxLength={80} placeholder="Do not enter a card number." />
      </label>
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save receipt"}
        </Button>
      </div>
    </form>
  );
}

export function ClaimForm({
  invoiceId,
  payerSet,
  claim,
}: {
  invoiceId: string;
  payerSet: boolean;
  claim: { status: string; rejectionReason: string; insurerAmount: number; patientShare: number } | null;
}) {
  const [state, action, pending] = useActionState(claimAction, {});
  const status = claim?.status as ClaimStatusName | undefined;
  return (
    <form action={action} className="grid gap-3 rounded-lg border border-blue-100 bg-white p-4">
      <h2 className="font-semibold text-blue-950">Insurance claim</h2>
      <input type="hidden" name="invoiceId" value={invoiceId} />
      {claim ? (
        <p className="text-sm">
          {status ? claimStatusLabels[status] : claim.status}
          {status && status !== "DRAFT" ? ` · insurer ${claim.insurerAmount.toFixed(2)} · patient ${claim.patientShare.toFixed(2)}` : ""}
        </p>
      ) : (
        <p className="text-sm text-slate-600">{payerSet ? "No claim yet." : "Choose a payer before creating a claim."}</p>
      )}
      {claim?.status === "REJECTED" && claim.rejectionReason ? <p className="text-sm">Reason: {claim.rejectionReason}</p> : null}
      {claim?.status === "SUBMITTED" ? (
        <label className="flex flex-col gap-1.5 text-sm">
          Rejection reason
          <textarea className={fieldClassName} name="reason" rows={3} maxLength={500} />
        </label>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {!claim && payerSet ? (
          <button type="submit" name="intent" value="create" disabled={pending} className={buttonClassName}>
            Create draft
          </button>
        ) : null}
        {claim?.status === "DRAFT" ? (
          <button type="submit" name="intent" value="submitted" disabled={pending} className={buttonClassName}>
            Submit
          </button>
        ) : null}
        {claim?.status === "SUBMITTED" ? (
          <>
            <button type="submit" name="intent" value="approved" disabled={pending} className={buttonClassName}>
              Approve
            </button>
            <button type="submit" name="intent" value="rejected" disabled={pending} className={buttonClassName}>
              Reject
            </button>
          </>
        ) : null}
        {claim?.status === "APPROVED" ? (
          <button type="submit" name="intent" value="paid" disabled={pending} className={buttonClassName}>
            Mark paid
          </button>
        ) : null}
      </div>
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
    </form>
  );
}
