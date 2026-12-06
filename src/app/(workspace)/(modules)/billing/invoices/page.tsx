import Link from "next/link";
import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { requireModule } from "@/lib/session";
import { money } from "../money";
import { BillingFrame } from "../nav";
import { listInvoices } from "../records";
import { formatWhen } from "../time";

export default function InvoicesPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Invoices />
    </Suspense>
  );
}

async function Invoices() {
  const user = await requireModule("billing");
  const invoices = await listInvoices();
  await logAction({ userId: user.id, action: "VIEW", entity: "Invoice", entityId: "list" });
  return (
    <BillingFrame current="invoices">
      <h1 className="text-2xl font-semibold text-blue-950">Invoices</h1>
      {invoices.length === 0 ? (
        <p className="rounded-lg border border-blue-100 bg-white p-4 text-sm text-slate-600">No invoices yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-blue-100 bg-white">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-blue-50 text-blue-950">
              <tr>
                <th className="px-4 py-2 font-medium">Invoice</th>
                <th className="px-4 py-2 font-medium">Patient</th>
                <th className="px-4 py-2 font-medium">Total</th>
                <th className="px-4 py-2 font-medium">Balance</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((invoice) => (
                <tr key={invoice.id} className="border-t border-blue-50">
                  <td className="px-4 py-2">
                    <Link href={`/billing/invoices/${invoice.id}`} className="font-medium text-blue-800">
                      {invoice.number}
                    </Link>
                    <div className="text-slate-500">
                      {invoice.kind === "ADMISSION" ? "Admission" : "Visit"} · {formatWhen(invoice.createdAt)}
                    </div>
                  </td>
                  <td className="px-4 py-2">{invoice.patient ? `${invoice.patient.fullName} · ${invoice.patient.mrn}` : "Patient"}</td>
                  <td className="px-4 py-2">{money(invoice.totals.total)}</td>
                  <td className="px-4 py-2">{money(invoice.totals.patientBalance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </BillingFrame>
  );
}
