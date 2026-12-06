import type { Prisma } from "@prisma/client";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { bedDays, invoiceTotals, roundMoney } from "./money";

type Tx = Prisma.TransactionClient;

async function nextNumber(tx: Tx, kind: "INV" | "RCT") {
  const latest =
    kind === "INV"
      ? await tx.invoice.findFirst({ orderBy: { number: "desc" }, select: { number: true } })
      : await tx.payment.findFirst({ orderBy: { receiptNumber: "desc" }, select: { receiptNumber: true } });
  const current = latest ? ("number" in latest ? latest.number : latest.receiptNumber) : "";
  const sequence = current ? Number(current.replace(/\D/g, "")) + 1 : 1;
  return `${kind}-${String(sequence).padStart(6, "0")}`;
}

async function serviceByCode(tx: Tx, code: string) {
  return tx.servicePrice.findUnique({ where: { code } });
}

async function departmentName(tx: Tx, name: string) {
  const department = await tx.department.findUnique({ where: { name }, select: { name: true } });
  return department?.name ?? name;
}

async function ensureInvoice(
  tx: Tx,
  input: { patientId: string; encounterId?: string | null; admissionId?: string | null },
): Promise<{ invoice: { id: string; admissionId: string | null; number: string }; created: boolean }> {
  if (input.admissionId) {
    const existing = await tx.invoice.findUnique({ where: { admissionId: input.admissionId } });
    if (existing) {
      return { invoice: existing, created: false };
    }
    const invoice = await tx.invoice.create({
      data: {
        number: await nextNumber(tx, "INV"),
        patientId: input.patientId,
        kind: "ADMISSION",
        admissionId: input.admissionId,
      },
    });
    return { invoice, created: true };
  }
  if (!input.encounterId) {
    throw new Error("A charge needs a visit or an admission.");
  }
  const admission = await tx.admission.findUnique({ where: { encounterId: input.encounterId }, select: { id: true, patientId: true } });
  if (admission) {
    return ensureInvoice(tx, { patientId: admission.patientId, admissionId: admission.id });
  }
  const existing = await tx.invoice.findUnique({ where: { encounterId: input.encounterId } });
  if (existing) {
    return { invoice: existing, created: false };
  }
  const invoice = await tx.invoice.create({
    data: {
      number: await nextNumber(tx, "INV"),
      patientId: input.patientId,
      kind: "VISIT",
      encounterId: input.encounterId,
    },
  });
  return { invoice, created: true };
}

async function addCharge(
  tx: Tx,
  input: {
    patientId: string;
    encounterId?: string | null;
    admissionId?: string | null;
    appointmentId?: string | null;
    orderId?: string | null;
    fillId?: string | null;
    bedStayId?: string | null;
    serviceCode: string;
    category: string;
    description: string;
    quantity: number;
    unitAmount: number;
    departmentName: string;
  },
) {
  const amount = roundMoney(input.unitAmount * input.quantity);
  const ensured = await ensureInvoice(tx, input);
  const invoice = ensured.invoice;
  const charge = await tx.charge.create({
    data: {
      patientId: input.patientId,
      encounterId: input.encounterId ?? null,
      admissionId: invoice.admissionId,
      appointmentId: input.appointmentId ?? null,
      orderId: input.orderId ?? null,
      fillId: input.fillId ?? null,
      bedStayId: input.bedStayId ?? null,
      serviceCode: input.serviceCode,
      category: input.category,
      description: input.description,
      quantity: input.quantity,
      unitAmount: input.unitAmount,
      amount,
      departmentName: input.departmentName,
    },
  });
  await tx.invoiceLine.create({
    data: { invoiceId: invoice.id, chargeId: charge.id, description: input.description, amount },
  });
  return {
    charge,
    createdInvoice: ensured.created ? { id: invoice.id, number: invoice.number } : null,
  };
}

export async function recordOrderCharge(
  actorId: string,
  input: {
    orderId: string;
    patientId: string;
    encounterId: string;
    amount: number | null;
    itemCode: string;
  },
) {
  if (input.amount == null || !input.itemCode) {
    return null;
  }
  const existing = await prisma.charge.findUnique({ where: { orderId: input.orderId } });
  if (existing) {
    return existing;
  }
  const saved = await prisma.$transaction(async (tx) => {
    const service = await serviceByCode(tx, input.itemCode);
    const category = service?.category ?? (input.itemCode.includes(":") ? "RADIOLOGY" : "LAB");
    const unitAmount = service?.amount ?? input.amount ?? 0;
    const description = service?.name ?? input.itemCode;
    const department = await departmentName(tx, category === "RADIOLOGY" ? "Radiology" : "Laboratory");
    return addCharge(tx, {
      patientId: input.patientId,
      encounterId: input.encounterId,
      orderId: input.orderId,
      serviceCode: input.itemCode,
      category,
      description,
      quantity: 1,
      unitAmount,
      departmentName: department,
    });
  });
  await logPosted(actorId, saved);
  return saved.charge;
}

export async function voidOrderCharge(actorId: string, orderId: string) {
  const charge = await prisma.charge.findUnique({ where: { orderId } });
  if (!charge || charge.fillId) {
    return;
  }
  await prisma.charge.delete({ where: { id: charge.id } });
  await logAction({
    userId: actorId,
    action: "UPDATE",
    entity: "Charge",
    entityId: charge.id,
    details: { change: "removed", orderId, patientId: charge.patientId },
  });
}

export async function postConsultationCharge(
  actorId: string,
  appointment: {
    id: string;
    patientId: string;
    encounterId: string | null;
    departmentId: string;
  },
) {
  if (!appointment.encounterId) {
    return null;
  }
  const existing = await prisma.charge.findUnique({ where: { appointmentId: appointment.id } });
  if (existing) {
    return existing;
  }
  const saved = await prisma.$transaction(async (tx) => {
    const service = await serviceByCode(tx, "CONSULT");
    const department = await tx.department.findUnique({ where: { id: appointment.departmentId }, select: { name: true } });
    return addCharge(tx, {
      patientId: appointment.patientId,
      encounterId: appointment.encounterId,
      appointmentId: appointment.id,
      serviceCode: "CONSULT",
      category: "CONSULTATION",
      description: service?.name ?? "Consultation",
      quantity: 1,
      unitAmount: service?.amount ?? 0,
      departmentName: department?.name ?? "",
    });
  });
  await logPosted(actorId, saved);
  return saved.charge;
}

export async function postDrugCharge(
  tx: Tx,
  input: {
    patientId: string;
    encounterId: string;
    orderId: string;
    fillId: string;
    formularyDrugId: string;
    description: string;
    quantity: number;
    unitPrice: number;
  },
) {
  const existing = await tx.charge.findUnique({ where: { fillId: input.fillId } });
  if (existing) {
    return { charge: existing, createdInvoice: null };
  }
  const service = await tx.servicePrice.findFirst({ where: { catalogId: input.formularyDrugId, category: "DRUG" } });
  const unitAmount = service?.amount ?? input.unitPrice;
  return addCharge(tx, {
    patientId: input.patientId,
    encounterId: input.encounterId,
    orderId: input.orderId,
    fillId: input.fillId,
    serviceCode: service?.code ?? `DRUG-${input.formularyDrugId}`,
    category: "DRUG",
    description: service?.name ?? input.description,
    quantity: input.quantity,
    unitAmount,
    departmentName: await departmentName(tx, "Pharmacy"),
  });
}

export async function postBedCharges(tx: Tx, admissionId: string) {
  const admission = await tx.admission.findUnique({
    where: { id: admissionId },
    include: { stays: { include: { bed: { include: { ward: { include: { department: true } } } } } } },
  });
  if (!admission) {
    return { charges: [], createdInvoice: null };
  }
  const created: { id: string; patientId: string; amount: number; serviceCode: string; category: string }[] = [];
  let createdInvoice: { id: string; number: string } | null = null;
  for (const stay of admission.stays) {
    if (!stay.endedAt) {
      continue;
    }
    const existing = await tx.charge.findUnique({ where: { bedStayId: stay.id } });
    if (existing) {
      continue;
    }
    const code = `BED-${stay.bed.type}`;
    const service = await serviceByCode(tx, code);
    const days = bedDays(stay.startedAt, stay.endedAt);
    const saved = await addCharge(tx, {
      patientId: admission.patientId,
      encounterId: admission.encounterId,
      admissionId: admission.id,
      bedStayId: stay.id,
      serviceCode: code,
      category: "BED_DAY",
      description: `${service?.name ?? stay.bed.type} x ${days}`,
      quantity: days,
      unitAmount: service?.amount ?? 0,
      departmentName: stay.bed.ward.department.name,
    });
    created.push(saved.charge);
    createdInvoice = createdInvoice ?? saved.createdInvoice;
  }
  return { charges: created, createdInvoice };
}

export async function previewAdmissionBalance(admissionId: string) {
  const admission = await prisma.admission.findUnique({
    where: { id: admissionId },
    include: {
      stays: { include: { bed: true } },
    },
  });
  if (!admission || admission.status !== "ADMITTED") {
    return 0;
  }
  const invoice = await prisma.invoice.findUnique({
    where: { admissionId },
    include: { lines: true, payments: true, payer: true },
  });
  const lines = invoice?.lines.map((line) => ({ amount: line.amount })) ?? [];
  const now = new Date();
  for (const stay of admission.stays) {
    const billed = await prisma.charge.findUnique({ where: { bedStayId: stay.id }, select: { id: true } });
    if (billed) {
      continue;
    }
    const service = await prisma.servicePrice.findUnique({ where: { code: `BED-${stay.bed.type}` } });
    const days = bedDays(stay.startedAt, stay.endedAt ?? now);
    lines.push({ amount: roundMoney((service?.amount ?? 0) * days) });
  }
  return invoiceTotals({
    discount: invoice?.discount ?? 0,
    taxPercent: invoice?.taxPercent ?? 0,
    payer: invoice?.payer ?? null,
    lines,
    payments: invoice?.payments ?? [],
  }).patientBalance;
}

async function logPosted(
  userId: string,
  saved: {
    charge: { id: string; patientId: string; amount: number; serviceCode: string; category: string };
    createdInvoice: { id: string; number: string } | null;
  },
) {
  await logAction({
    userId,
    action: "CREATE",
    entity: "Charge",
    entityId: saved.charge.id,
    details: {
      patientId: saved.charge.patientId,
      amount: saved.charge.amount,
      serviceCode: saved.charge.serviceCode,
      category: saved.charge.category,
      source: saved.charge.category,
    },
  });
  if (saved.createdInvoice) {
    await logAction({
      userId,
      action: "CREATE",
      entity: "Invoice",
      entityId: saved.createdInvoice.id,
      details: { number: saved.createdInvoice.number },
    });
  }
}

export async function postProcedureCharge(
  tx: Tx,
  input: {
    patientId: string;
    encounterId?: string | null;
    admissionId?: string | null;
    serviceCode: string;
    description: string;
    quantity: number;
    unitAmount: number;
  },
) {
  return addCharge(tx, {
    ...input,
    category: "PROCEDURE",
    departmentName: await departmentName(tx, "Administration"),
  });
}

export async function auditPosted(
  userId: string,
  saved: {
    charge: { id: string; patientId: string; amount: number; serviceCode: string; category: string };
    createdInvoice: { id: string; number: string } | null;
  },
) {
  await logPosted(userId, saved);
}

export async function logCharges(
  userId: string,
  charges: { id: string; patientId: string; amount: number; serviceCode: string; category: string }[],
  createdInvoice?: { id: string; number: string } | null,
) {
  for (const charge of charges) {
    await logPosted(userId, { charge, createdInvoice: null });
  }
  if (createdInvoice) {
    await logAction({
      userId,
      action: "CREATE",
      entity: "Invoice",
      entityId: createdInvoice.id,
      details: { number: createdInvoice.number },
    });
  }
}

export { invoiceTotals, nextNumber };
