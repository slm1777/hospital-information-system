import Link from "next/link";
import { logAction } from "@/lib/audit";
import { canAccessModule, type AppRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { invoiceTotals, money } from "./money";

export async function PatientInvoices({ patientId, viewerId, role }: { patientId: string; viewerId: string; role: AppRole }) {
  const invoices = await prisma.invoice.findMany({
    where: { patientId },
    orderBy: { createdAt: "desc" },
    include: { lines: true, payments: true, payer: true },
  });
  await logAction({
    userId: viewerId,
    action: "VIEW",
    entity: "Invoice",
    entityId: patientId,
    details: { scope: "patient" },
  });
  if (invoices.length === 0) {
    return <p className="rounded-lg border border-blue-100 bg-white p-4 text-sm text-slate-600">No invoices yet.</p>;
  }
  const linked = canAccessModule(role, "billing");
  return (
    <section className="rounded-lg border border-blue-100 bg-white p-4">
      <h2 className="mb-3 text-lg font-semibold text-blue-950">Invoices</h2>
      <ul className="flex flex-col gap-2 text-sm">
        {invoices.map((invoice) => {
          const totals = invoiceTotals(invoice);
          const label = `${invoice.number} · ${invoice.kind === "ADMISSION" ? "Admission" : "Visit"} · total ${money(totals.total)} · balance ${money(totals.patientBalance)}`;
          return (
            <li key={invoice.id}>
              {linked ? (
                <Link href={`/billing/invoices/${invoice.id}`} className="font-medium text-blue-800">
                  {label}
                </Link>
              ) : (
                label
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
