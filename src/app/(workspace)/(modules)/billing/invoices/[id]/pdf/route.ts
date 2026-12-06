import { logAction } from "@/lib/audit";
import { hospitalName } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { money, invoiceTotals } from "../../../money";
import { buildInvoicePdf } from "../../../pdf";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireModule("billing");
  const { id } = await context.params;
  const invoice = await prisma.invoice.findUnique({
    where: { id },
    include: {
      lines: { include: { charge: true } },
      payments: { orderBy: { createdAt: "asc" } },
      payer: true,
    },
  });
  if (!invoice) {
    return new Response("This invoice is no longer available.", { status: 404 });
  }
  const patient = await prisma.patient.findUnique({
    where: { id: invoice.patientId },
    select: { fullName: true, mrn: true },
  });
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "Invoice",
    entityId: invoice.id,
    details: { scope: "pdf" },
  });
  const totals = invoiceTotals(invoice);
  const lines = [...invoice.lines].sort((left, right) => left.charge.createdAt.getTime() - right.charge.createdAt.getTime());
  const pdf = buildInvoicePdf([
    { text: hospitalName },
    { heading: "Invoice", text: `${invoice.number} · ${invoice.kind === "ADMISSION" ? "Admission" : "Visit"}` },
    { heading: "Patient", text: patient ? `${patient.fullName}, ${patient.mrn}` : "Patient" },
    ...lines.map((line) => ({ text: `${line.description} ${money(line.amount)}` })),
    { heading: "Discount", text: money(totals.discount) },
    { heading: "Tax", text: money(totals.tax) },
    { heading: "Total", text: money(totals.total) },
    { heading: "Patient share", text: money(totals.patientShare) },
    { heading: "Insurer share", text: money(totals.insurerShare) },
    ...invoice.payments.map((payment) => ({
      text: `${payment.receiptNumber} ${payment.kind === "REFUND" ? "Refund" : "Payment"} ${payment.method === "CARD" ? "Card" : "Cash"} ${money(payment.amount)}`,
    })),
    { heading: "Balance", text: money(totals.patientBalance) },
  ]);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${invoice.number}.pdf"`,
    },
  });
}
