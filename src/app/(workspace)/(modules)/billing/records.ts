import { Prisma } from "@prisma/client";
import { logAction } from "@/lib/audit";
import type { AppRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { recordVisitPaymentIfPaid } from "@/lib/workflows/record";
import { canManageBilling } from "./access";
import { claimStatuses, type ClaimStatusName } from "./labels";
import { invoiceTotals, roundMoney, startOfToday } from "./money";
import { auditPosted, nextNumber, postProcedureCharge } from "./post";
import { firstIssue, payerFields, rejectionReason } from "./schema";

type Actor = { id: string; role: AppRole };

const invoiceGraph = {
  lines: { include: { charge: true } },
  payments: { orderBy: { createdAt: "asc" as const } },
  payer: true,
  claim: true,
} satisfies Prisma.InvoiceInclude;

type LoadedInvoice = Prisma.InvoiceGetPayload<{ include: typeof invoiceGraph }>;

class BillingRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BillingRuleError";
  }
}

function denied(actor: Actor) {
  if (!canManageBilling(actor.role)) {
    return { error: "An accountant manages billing." };
  }
  return null;
}

function ruled(error: unknown) {
  if (error instanceof BillingRuleError) {
    return { error: error.message };
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    return { error: "That payer is already on the list." };
  }
  return null;
}

function locked(invoice: { claim: { status: string } | null }) {
  return Boolean(invoice.claim && invoice.claim.status !== "DRAFT");
}

function sorted(invoice: LoadedInvoice) {
  return {
    ...invoice,
    lines: [...invoice.lines].sort((left, right) => left.charge.createdAt.getTime() - right.charge.createdAt.getTime()),
  };
}

async function loadInvoice(id: string) {
  const invoice = await prisma.invoice.findUnique({ where: { id }, include: invoiceGraph });
  return invoice ? sorted(invoice) : null;
}

export async function listPrices() {
  return prisma.servicePrice.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }] });
}

export async function updatePrices(actor: Actor, rows: { id: string; amount: number }[]) {
  const block = denied(actor);
  if (block) {
    return block;
  }
  const updates = [];
  for (const row of rows) {
    if (!Number.isFinite(row.amount) || row.amount < 0 || row.amount > 100000) {
      return { error: "Enter a price from 0 to 100000." };
    }
    updates.push({ id: row.id, amount: roundMoney(row.amount) });
  }
  const current = await prisma.servicePrice.findMany({ where: { id: { in: updates.map((row) => row.id) } } });
  if (current.length !== updates.length) {
    return { error: "A price on this list is no longer available." };
  }
  const known = new Map(current.map((row) => [row.id, row.amount]));
  for (const row of updates) {
    if (known.get(row.id) === row.amount) {
      continue;
    }
    await prisma.servicePrice.update({ where: { id: row.id }, data: { amount: row.amount } });
    await logAction({
      userId: actor.id,
      action: "UPDATE",
      entity: "ServicePrice",
      entityId: row.id,
      details: { amount: row.amount },
    });
  }
  return { ok: true as const };
}

export async function listInvoices() {
  const invoices = await prisma.invoice.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { lines: true, payments: true, payer: true },
  });
  const patients = await prisma.patient.findMany({
    where: { id: { in: invoices.map((invoice) => invoice.patientId) } },
    select: { id: true, fullName: true, mrn: true },
  });
  const byId = new Map(patients.map((patient) => [patient.id, patient]));
  return invoices.map((invoice) => ({
    id: invoice.id,
    number: invoice.number,
    kind: invoice.kind,
    createdAt: invoice.createdAt,
    patient: byId.get(invoice.patientId) ?? null,
    totals: invoiceTotals(invoice),
  }));
}

export async function getInvoice(id: string) {
  return loadInvoice(id);
}

export async function procedurePrices() {
  return prisma.servicePrice.findMany({ where: { category: "PROCEDURE" }, orderBy: { name: "asc" } });
}

export async function updateInvoiceTerms(
  actor: Actor,
  input: { invoiceId: string; discount: number; taxPercent: number; payerId: string },
) {
  const block = denied(actor);
  if (block) {
    return block;
  }
  if (!Number.isFinite(input.discount) || input.discount < 0 || input.discount > 100000) {
    return { error: "Enter a discount from 0 to the invoice subtotal." };
  }
  if (!Number.isFinite(input.taxPercent) || input.taxPercent < 0 || input.taxPercent > 100) {
    return { error: "Enter a tax percent from 0 to 100." };
  }
  const invoice = await loadInvoice(input.invoiceId);
  if (!invoice) {
    return { error: "This invoice is no longer available." };
  }
  if (locked(invoice)) {
    return { error: "Discount, tax, and payer stay fixed after the claim leaves draft." };
  }
  const discount = roundMoney(input.discount);
  const subtotal = invoiceTotals(invoice).subtotal;
  if (discount > subtotal) {
    return { error: "Discount cannot exceed the subtotal." };
  }
  const taxPercent = roundMoney(input.taxPercent);
  const payerId = input.payerId || null;
  if (payerId) {
    const payer = await prisma.payer.findUnique({ where: { id: payerId }, select: { id: true } });
    if (!payer) {
      return { error: "Choose a payer from the list." };
    }
  }
  if (invoice.claim && !payerId) {
    return { error: "Keep a payer while a claim exists." };
  }
  await prisma.invoice.update({
    where: { id: invoice.id },
    data: { discount, taxPercent, payerId },
  });
  if (invoice.claim && payerId) {
    await prisma.insuranceClaim.update({ where: { id: invoice.claim.id }, data: { payerId } });
  }
  await logAction({
    userId: actor.id,
    action: "UPDATE",
    entity: "Invoice",
    entityId: invoice.id,
    details: { discount, taxPercent, payerId },
  });
  return { ok: true as const };
}

export async function addProcedure(actor: Actor, input: { invoiceId: string; serviceId: string; quantity: number }) {
  const block = denied(actor);
  if (block) {
    return block;
  }
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 100) {
    return { error: "Enter a quantity from 1 to 100." };
  }
  try {
    const saved = await prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findUnique({ where: { id: input.invoiceId }, include: { claim: true } });
      if (!invoice) {
        throw new BillingRuleError("This invoice is no longer available.");
      }
      if (locked(invoice)) {
        throw new BillingRuleError("Lines stay fixed after the claim leaves draft.");
      }
      const service = await tx.servicePrice.findFirst({ where: { id: input.serviceId, category: "PROCEDURE" } });
      if (!service) {
        throw new BillingRuleError("Choose a procedure from the price list.");
      }
      return postProcedureCharge(tx, {
        patientId: invoice.patientId,
        encounterId: invoice.encounterId,
        admissionId: invoice.admissionId,
        serviceCode: service.code,
        description: input.quantity > 1 ? `${service.name} x ${input.quantity}` : service.name,
        quantity: input.quantity,
        unitAmount: service.amount,
      });
    });
    await auditPosted(actor.id, saved);
    return { ok: true as const };
  } catch (error) {
    const known = ruled(error);
    if (known) {
      return known;
    }
    throw error;
  }
}

export async function takePayment(
  actor: Actor,
  input: { invoiceId: string; amount: number; method: string; kind: string; note: string },
) {
  const block = denied(actor);
  if (block) {
    return block;
  }
  if (input.method !== "CASH" && input.method !== "CARD") {
    return { error: "Choose cash or card." };
  }
  if (input.kind !== "PAYMENT" && input.kind !== "REFUND") {
    return { error: "Choose a payment or a refund." };
  }
  if (!Number.isFinite(input.amount) || input.amount <= 0 || input.amount > 100000) {
    return { error: "Enter an amount from 0.01 to 100000." };
  }
  const note = input.note.trim();
  if (note.length > 80) {
    return { error: "Keep the note under 80 characters." };
  }
  const amount = roundMoney(input.amount);
  try {
    const payment = await prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findUnique({ where: { id: input.invoiceId }, include: invoiceGraph });
      if (!invoice) {
        throw new BillingRuleError("This invoice is no longer available.");
      }
      const totals = invoiceTotals(invoice);
      if (input.kind === "PAYMENT" && amount > roundMoney(totals.patientBalance)) {
        throw new BillingRuleError("A payment cannot exceed the patient balance.");
      }
      if (input.kind === "REFUND" && amount > roundMoney(totals.paid)) {
        throw new BillingRuleError("A refund cannot exceed the amount paid.");
      }
      return tx.payment.create({
        data: {
          invoiceId: invoice.id,
          amount,
          method: input.method,
          kind: input.kind,
          receiptNumber: await nextNumber(tx, "RCT"),
          note,
          createdById: actor.id,
        },
      });
    });
    await logAction({
      userId: actor.id,
      action: "CREATE",
      entity: "Payment",
      entityId: payment.id,
      details: { amount: payment.amount, method: payment.method, kind: payment.kind },
    });
    if (input.kind === "PAYMENT") {
      const invoice = await prisma.invoice.findUnique({
        where: { id: payment.invoiceId },
        select: { encounterId: true },
      });
      await recordVisitPaymentIfPaid(invoice?.encounterId ?? null, actor.id);
    }
    return { ok: true as const };
  } catch (error) {
    const known = ruled(error);
    if (known) {
      return known;
    }
    throw error;
  }
}

export async function listPayers() {
  return prisma.payer.findMany({ orderBy: { name: "asc" } });
}

export async function addPayer(actor: Actor, input: { name: string; coveragePercent: string }) {
  const block = denied(actor);
  if (block) {
    return block;
  }
  const parsed = payerFields.safeParse(input);
  if (!parsed.success) {
    return { error: firstIssue(parsed.error) };
  }
  try {
    const payer = await prisma.payer.create({
      data: { name: parsed.data.name, coveragePercent: parsed.data.coveragePercent },
    });
    await logAction({
      userId: actor.id,
      action: "CREATE",
      entity: "Payer",
      entityId: payer.id,
      details: { coveragePercent: payer.coveragePercent },
    });
    return { ok: true as const };
  } catch (error) {
    const known = ruled(error);
    if (known) {
      return known;
    }
    throw error;
  }
}

export async function saveClaim(actor: Actor, input: { invoiceId: string; intent: string; reason: string }) {
  const block = denied(actor);
  if (block) {
    return block;
  }
  const invoice = await loadInvoice(input.invoiceId);
  if (!invoice) {
    return { error: "This invoice is no longer available." };
  }
  if (input.intent === "create") {
    if (!invoice.payerId) {
      return { error: "Choose a payer before creating a claim." };
    }
    if (invoice.claim) {
      return { error: "This invoice already has a claim." };
    }
    const claim = await prisma.insuranceClaim.create({
      data: { invoiceId: invoice.id, payerId: invoice.payerId, status: "DRAFT" },
    });
    await logAction({
      userId: actor.id,
      action: "CREATE",
      entity: "InsuranceClaim",
      entityId: claim.id,
      details: { status: "DRAFT" },
    });
    return { ok: true as const };
  }
  if (!invoice.claim) {
    return { error: "Create a claim first." };
  }
  const next = input.intent.toUpperCase();
  if (!claimStatuses.includes(next as ClaimStatusName)) {
    return { error: "Choose a claim status." };
  }
  const status = next as ClaimStatusName;
  const allowed =
    (status === "SUBMITTED" && invoice.claim.status === "DRAFT") ||
    ((status === "APPROVED" || status === "REJECTED") && invoice.claim.status === "SUBMITTED") ||
    (status === "PAID" && invoice.claim.status === "APPROVED");
  if (!allowed) {
    return { error: "This claim cannot move to that status." };
  }
  let reason = "";
  if (status === "REJECTED") {
    const parsed = rejectionReason.safeParse(input.reason);
    if (!parsed.success) {
      return { error: firstIssue(parsed.error) };
    }
    reason = parsed.data;
  }
  const totals = invoiceTotals(invoice);
  const claimed = await prisma.insuranceClaim.updateMany({
    where: { id: invoice.claim.id, status: invoice.claim.status },
    data: {
      status,
      ...(status === "REJECTED" ? { rejectionReason: reason } : {}),
      ...(status === "SUBMITTED"
        ? { insurerAmount: totals.insurerShare, patientShare: totals.patientShare }
        : {}),
    },
  });
  if (claimed.count !== 1) {
    return { error: "This claim was already updated." };
  }
  await logAction({
    userId: actor.id,
    action: "UPDATE",
    entity: "InsuranceClaim",
    entityId: invoice.claim.id,
    details: { status },
  });
  return { ok: true as const };
}

export async function accountingReport() {
  const start = startOfToday();
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  const [payments, charges, invoices, claims] = await Promise.all([
    prisma.payment.findMany({ where: { createdAt: { gte: start, lt: end } } }),
    prisma.charge.findMany({ where: { createdAt: { gte: start, lt: end } } }),
    prisma.invoice.findMany({ include: { lines: true, payments: true, payer: true, claim: true } }),
    prisma.insuranceClaim.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  const cash = { CASH: { payment: 0, refund: 0 }, CARD: { payment: 0, refund: 0 } };
  for (const payment of payments) {
    const method = payment.method === "CARD" ? "CARD" : "CASH";
    const kind = payment.kind === "REFUND" ? "refund" : "payment";
    cash[method][kind] = roundMoney(cash[method][kind] + payment.amount);
  }
  const byDepartment = new Map<string, number>();
  const byService = new Map<string, number>();
  for (const charge of charges) {
    const department = charge.departmentName || "Unassigned";
    byDepartment.set(department, roundMoney((byDepartment.get(department) ?? 0) + charge.amount));
    byService.set(charge.category, roundMoney((byService.get(charge.category) ?? 0) + charge.amount));
  }
  const patients = await prisma.patient.findMany({
    where: { id: { in: invoices.map((invoice) => invoice.patientId) } },
    select: { id: true, fullName: true, mrn: true },
  });
  const byId = new Map(patients.map((patient) => [patient.id, patient]));
  const outstanding = invoices
    .map((invoice) => ({
      id: invoice.id,
      number: invoice.number,
      patient: byId.get(invoice.patientId) ?? null,
      balance: invoiceTotals(invoice).patientBalance,
    }))
    .filter((row) => row.balance > 0.009)
    .slice(0, 40);
  const openClaims = invoices.filter((invoice) => {
    const status = invoice.claim?.status;
    return status === "DRAFT" || status === "SUBMITTED" || status === "APPROVED";
  }).length;
  return {
    cash,
    net: roundMoney(
      cash.CASH.payment + cash.CARD.payment - cash.CASH.refund - cash.CARD.refund,
    ),
    byDepartment: [...byDepartment.entries()].sort((left, right) => left[0].localeCompare(right[0])),
    byService: [...byService.entries()].sort((left, right) => left[0].localeCompare(right[0])),
    outstanding,
    openClaims,
    claims: claims.map((row) => ({ status: row.status, count: row._count._all })),
  };
}
