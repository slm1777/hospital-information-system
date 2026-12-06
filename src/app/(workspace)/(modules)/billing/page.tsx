import Link from "next/link";
import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { requireModule } from "@/lib/session";
import { categoryLabels, claimStatusLabels, isCategory, type ClaimStatusName } from "./labels";
import { money } from "./money";
import { BillingFrame } from "./nav";
import { accountingReport } from "./records";

export default function BillingPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Reports />
    </Suspense>
  );
}

async function Reports() {
  const user = await requireModule("billing");
  const report = await accountingReport();
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "Invoice",
    entityId: "report",
    details: { scope: "accounting" },
  });
  return (
    <BillingFrame current="reports">
      <h1 className="text-2xl font-semibold text-blue-950">Billing</h1>
      <section className="rounded-lg border border-blue-100 bg-white p-4">
        <h2 className="mb-3 font-semibold text-blue-950">Daily cash</h2>
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div>Cash received: {money(report.cash.CASH.payment)}</div>
          <div>Card received: {money(report.cash.CARD.payment)}</div>
          <div>Cash refunds: {money(report.cash.CASH.refund)}</div>
          <div>Card refunds: {money(report.cash.CARD.refund)}</div>
          <div className="font-medium">Net: {money(report.net)}</div>
        </dl>
      </section>
      <section className="grid gap-4 lg:grid-cols-2">
        <ReportTable title="Revenue by department" rows={report.byDepartment} labelFor={(value) => value} />
        <ReportTable
          title="Revenue by service"
          rows={report.byService}
          labelFor={(value) => (isCategory(value) ? categoryLabels[value] : value)}
        />
      </section>
      <section className="rounded-lg border border-blue-100 bg-white p-4">
        <h2 className="mb-3 font-semibold text-blue-950">Outstanding balances</h2>
        {report.outstanding.length === 0 ? (
          <p className="text-sm text-slate-600">No patient balance is outstanding.</p>
        ) : (
          <ul className="flex flex-col gap-2 text-sm">
            {report.outstanding.map((row) => (
              <li key={row.id}>
                <Link href={`/billing/invoices/${row.id}`} className="font-medium text-blue-800">
                  {row.number}
                </Link>{" "}
                {row.patient ? `${row.patient.fullName} · ${row.patient.mrn}` : "Patient"} · {money(row.balance)}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="rounded-lg border border-blue-100 bg-white p-4">
        <h2 className="mb-3 font-semibold text-blue-950">Claim status</h2>
        <p className="mb-2 text-sm">Open claims: {report.openClaims}</p>
        {report.claims.length === 0 ? (
          <p className="text-sm text-slate-600">No claims yet.</p>
        ) : (
          <ul className="flex flex-col gap-1 text-sm">
            {report.claims.map((row) => (
              <li key={row.status}>
                {(claimStatusLabels[row.status as ClaimStatusName] ?? row.status)}: {row.count}
              </li>
            ))}
          </ul>
        )}
      </section>
    </BillingFrame>
  );
}

function ReportTable({
  title,
  rows,
  labelFor,
}: {
  title: string;
  rows: [string, number][];
  labelFor: (value: string) => string;
}) {
  return (
    <section className="rounded-lg border border-blue-100 bg-white p-4">
      <h2 className="mb-3 font-semibold text-blue-950">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-slate-600">No charges posted today.</p>
      ) : (
        <ul className="flex flex-col gap-1 text-sm">
          {rows.map(([label, amount]) => (
            <li key={label}>
              {labelFor(label)}: {money(amount)}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
