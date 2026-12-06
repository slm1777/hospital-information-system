export function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

export function money(amount: number) {
  return amount.toFixed(2);
}

export type TotalsInput = {
  discount: number;
  taxPercent: number;
  payer: { coveragePercent: number } | null;
  lines: { amount: number }[];
  payments: { kind: string; amount: number }[];
};

export function invoiceTotals(invoice: TotalsInput) {
  const subtotal = roundMoney(invoice.lines.reduce((sum, line) => sum + line.amount, 0));
  const discount = Math.min(Math.max(invoice.discount, 0), subtotal);
  const taxable = roundMoney(subtotal - discount);
  const tax = roundMoney((taxable * invoice.taxPercent) / 100);
  const total = roundMoney(taxable + tax);
  const coverage = invoice.payer?.coveragePercent ?? 0;
  const insurerShare = roundMoney((total * coverage) / 100);
  const patientShare = roundMoney(total - insurerShare);
  const paid = roundMoney(
    invoice.payments.reduce((sum, payment) => sum + (payment.kind === "REFUND" ? -payment.amount : payment.amount), 0),
  );
  const patientBalance = roundMoney(patientShare - paid);
  return { subtotal, discount, tax, total, insurerShare, patientShare, paid, patientBalance };
}

export function bedDays(startedAt: Date, endedAt: Date) {
  const span = endedAt.getTime() - startedAt.getTime();
  return Math.max(1, Math.ceil(span / (24 * 60 * 60 * 1000)));
}

export function startOfToday() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}
