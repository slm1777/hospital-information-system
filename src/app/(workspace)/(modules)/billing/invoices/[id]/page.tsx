import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { ClaimForm, PaymentForm, ProcedureForm, TermsForm } from "../../forms";
import { money, invoiceTotals } from "../../money";
import { BillingFrame } from "../../nav";
import { getInvoice, listPayers, procedurePrices } from "../../records";
import { formatWhen } from "../../time";

export default function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Invoice params={params} />
    </Suspense>
  );
}

async function Invoice({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireModule("billing");
  const { id } = await params;
  const invoice = await getInvoice(id);
  if (!invoice) {
    notFound();
  }
  const [patient, payers, procedures] = await Promise.all([
    prisma.patient.findUnique({ where: { id: invoice.patientId }, select: { fullName: true, mrn: true } }),
    listPayers(),
    procedurePrices(),
  ]);
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "Invoice",
    entityId: invoice.id,
    details: { number: invoice.number },
  });
  const totals = invoiceTotals(invoice);
  const fixed = Boolean(invoice.claim && invoice.claim.status !== "DRAFT");
  return (
    <BillingFrame current="invoice">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-blue-950">{invoice.number}</h1>
          <p className="text-sm text-slate-600">
            {invoice.kind === "ADMISSION" ? "Admission" : "Visit"}
            {patient ? ` · ${patient.fullName} · ${patient.mrn}` : ""}
          </p>
        </div>
        <Link href={`/billing/invoices/${invoice.id}/pdf`} className="text-sm font-medium text-blue-800">
          Print PDF
        </Link>
      </div>
      <section className="overflow-x-auto rounded-lg border border-blue-100 bg-white">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-blue-50 text-blue-950">
            <tr>
              <th className="px-4 py-2 font-medium">Line</th>
              <th className="px-4 py-2 font-medium">Qty</th>
              <th className="px-4 py-2 font-medium">Amount</th>
            </tr>
          </thead>
          <tbody>
            {invoice.lines.map((line) => (
              <tr key={line.id} className="border-t border-blue-50">
                <td className="px-4 py-2">{line.description}</td>
                <td className="px-4 py-2">{line.charge.quantity}</td>
                <td className="px-4 py-2">{money(line.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <dl className="grid gap-2 rounded-lg border border-blue-100 bg-white p-4 text-sm sm:grid-cols-2">
        <div>Subtotal: {money(totals.subtotal)}</div>
        <div>Discount: {money(totals.discount)}</div>
        <div>Tax: {money(totals.tax)}</div>
        <div>Total: {money(totals.total)}</div>
        <div>Insurer share: {money(totals.insurerShare)}</div>
        <div>Patient share: {money(totals.patientShare)}</div>
        <div>Paid: {money(totals.paid)}</div>
        <div className="font-medium">Balance: {money(totals.patientBalance)}</div>
      </dl>
      {fixed ? (
        <p className="text-sm text-slate-600">Discount, tax, and payer stay fixed after the claim leaves draft.</p>
      ) : (
        <>
          <TermsForm
            invoiceId={invoice.id}
            discount={invoice.discount}
            taxPercent={invoice.taxPercent}
            payerId={invoice.payerId ?? ""}
            payers={payers}
          />
          <ProcedureForm invoiceId={invoice.id} services={procedures} />
        </>
      )}
      <PaymentForm invoiceId={invoice.id} />
      <section className="rounded-lg border border-blue-100 bg-white p-4">
        <h2 className="mb-3 font-semibold text-blue-950">Receipts</h2>
        {invoice.payments.length === 0 ? (
          <p className="text-sm text-slate-600">No payments yet.</p>
        ) : (
          <ul className="flex flex-col gap-2 text-sm">
            {invoice.payments.map((payment) => (
              <li key={payment.id}>
                {payment.receiptNumber} · {payment.kind === "REFUND" ? "Refund" : "Payment"} · {payment.method === "CARD" ? "Card" : "Cash"} ·{" "}
                {money(payment.amount)} · {formatWhen(payment.createdAt)}
              </li>
            ))}
          </ul>
        )}
      </section>
      <ClaimForm
        invoiceId={invoice.id}
        payerSet={Boolean(invoice.payerId)}
        claim={
          invoice.claim
            ? {
                status: invoice.claim.status,
                rejectionReason: invoice.claim.rejectionReason,
                insurerAmount: invoice.claim.insurerAmount,
                patientShare: invoice.claim.patientShare,
              }
            : null
        }
      />
    </BillingFrame>
  );
}
