import { logAction } from "@/lib/audit";
import { blocksOrder, orderTriggers } from "@/lib/cdss/engine";
import { evaluatePatient } from "@/lib/cdss/facts";
import type { CdssAlertView } from "@/lib/cdss/types";
import type { AppRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { advanceVisitResults, recordStep } from "@/lib/workflows/record";
import { postDrugCharge } from "../billing/post";
import { InventoryStockError, dispenseMedicineStock } from "../inventory/stock";
import { canDispense, canRecordAdministration } from "./access";
import { scheduleDoses } from "./schedule";
import { parseLocalInput } from "./time";

type Actor = { id: string; role: AppRole };

class PharmacyRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PharmacyRuleError";
  }
}

function ruled(error: unknown) {
  if (error instanceof PharmacyRuleError || error instanceof InventoryStockError) {
    return { error: error.message };
  }
  return null;
}

function overrideMap(overrides: { key: string; reason: string }[] | undefined) {
  return new Map((overrides ?? []).map((item) => [item.key, item.reason.trim()]));
}

export async function reviewAlerts(orderId: string) {
  const order = await prisma.order.findFirst({
    where: { id: orderId, type: "MEDICATION" },
    select: { id: true, patientId: true, medicationName: true, dose: true, status: true },
  });
  if (!order || order.status === "CANCELLED" || order.status === "COMPLETED") {
    return [];
  }
  const alerts = await evaluatePatient(order.patientId, orderTriggers("MEDICATION"), {
    medication: { name: order.medicationName, dose: order.dose },
  });
  return alerts.filter(blocksOrder);
}

export async function verifyOrder(
  actor: Actor,
  input: { orderId: string; overrides?: { key: string; reason: string }[] },
): Promise<{ error?: string; alerts?: CdssAlertView[] } | { ok: true }> {
  if (!canDispense(actor.role)) {
    return { error: "A pharmacist verifies the order." };
  }
  const order = await prisma.order.findFirst({
    where: { id: input.orderId, type: "MEDICATION" },
    include: { pharmacyFill: true },
  });
  if (!order || !order.formularyDrugId) {
    return { error: "This medication order is no longer available." };
  }
  if (order.status !== "ORDERED" || order.pharmacyFill) {
    return { error: "This order is not waiting for verification." };
  }
  const alerts = await reviewAlerts(order.id);
  const reasons = overrideMap(input.overrides);
  const attempted = (input.overrides ?? []).length > 0;
  const invalid = alerts.find((alert) => {
    const reason = reasons.get(alert.key) ?? "";
    return reason.length < 3 || reason.length > 500;
  });
  if (invalid) {
    return {
      alerts,
      ...(attempted ? { error: "Enter a reason for each alert. Keep each reason under 500 characters." } : {}),
    };
  }
  const verifiedAt = new Date();
  try {
    const saved = await prisma.$transaction(async (tx) => {
      const claimed = await tx.order.updateMany({
        where: { id: order.id, type: "MEDICATION", status: "ORDERED" },
        data: { status: "IN_PROGRESS" },
      });
      if (claimed.count !== 1) {
        throw new PharmacyRuleError("This order is not waiting for verification.");
      }
      const fill = await tx.pharmacyFill.create({
        data: {
          orderId: order.id,
          drugId: order.formularyDrugId!,
          status: "VERIFIED",
          verifiedById: actor.id,
          verifiedAt,
        },
      });
      const overrides = [];
      for (const alert of alerts) {
        overrides.push(
          await tx.cdssOverride.create({
            data: {
              ruleId: alert.ruleId,
              patientId: order.patientId,
              userId: actor.id,
              orderId: order.id,
              severity: alert.severity,
              reason: reasons.get(alert.key) ?? "",
            },
          }),
        );
      }
      return { fill, overrides };
    });
    await logAction({
      userId: actor.id,
      action: "CREATE",
      entity: "PharmacyFill",
      entityId: saved.fill.id,
      details: { orderId: order.id, patientId: order.patientId, status: "VERIFIED", drugId: order.formularyDrugId },
    });
    for (const override of saved.overrides) {
      await logAction({
        userId: actor.id,
        action: "CREATE",
        entity: "CdssOverride",
        entityId: override.id,
        details: { ruleId: override.ruleId, patientId: override.patientId, orderId: override.orderId, severity: override.severity },
      });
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

export async function rejectOrder(actor: Actor, input: { orderId: string; reason: string }) {
  if (!canDispense(actor.role)) {
    return { error: "A pharmacist rejects the order." };
  }
  const reason = input.reason.trim();
  if (reason.length < 3 || reason.length > 500) {
    return { error: "Enter a reason under 500 characters." };
  }
  const order = await prisma.order.findFirst({
    where: { id: input.orderId, type: "MEDICATION" },
    include: { pharmacyFill: true },
  });
  if (!order || !order.formularyDrugId) {
    return { error: "This medication order is no longer available." };
  }
  if (order.status === "CANCELLED" || order.status === "COMPLETED" || order.pharmacyFill?.status === "DISPENSED") {
    return { error: "This order can no longer be rejected." };
  }
  const rejectedAt = new Date();
  try {
    const fill = await prisma.$transaction(async (tx) => {
      const claimed = await tx.order.updateMany({
        where: { id: order.id, type: "MEDICATION", status: { in: ["ORDERED", "IN_PROGRESS"] } },
        data: { status: "CANCELLED" },
      });
      if (claimed.count !== 1) {
        throw new PharmacyRuleError("This order can no longer be rejected.");
      }
      if (order.pharmacyFill) {
        return tx.pharmacyFill.update({
          where: { id: order.pharmacyFill.id },
          data: { status: "REJECTED", rejectedById: actor.id, rejectedAt, rejectReason: reason },
        });
      }
      return tx.pharmacyFill.create({
        data: {
          orderId: order.id,
          drugId: order.formularyDrugId!,
          status: "REJECTED",
          rejectedById: actor.id,
          rejectedAt,
          rejectReason: reason,
        },
      });
    });
    await logAction({
      userId: actor.id,
      action: order.pharmacyFill ? "UPDATE" : "CREATE",
      entity: "PharmacyFill",
      entityId: fill.id,
      details: { orderId: order.id, patientId: order.patientId, status: "REJECTED" },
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

export async function dispenseOrder(actor: Actor, input: { orderId: string; quantity: string }) {
  if (!canDispense(actor.role)) {
    return { error: "A pharmacist dispenses the order." };
  }
  const quantity = Number(input.quantity);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1000) {
    return { error: "Enter a whole quantity from 1 to 1000." };
  }
  const order = await prisma.order.findFirst({
    where: { id: input.orderId, type: "MEDICATION" },
    include: { pharmacyFill: true, encounter: { select: { type: true } }, formularyDrug: true },
  });
  if (!order?.pharmacyFill || order.pharmacyFill.status !== "VERIFIED" || !order.formularyDrug) {
    return { error: "Verify the order before dispensing." };
  }
  const dispensedAt = new Date();
  const doses = order.encounter.type === "INPATIENT" ? scheduleDoses(order.frequency, dispensedAt) : [];
  try {
    const saved = await prisma.$transaction(async (tx) => {
      const issued = await dispenseMedicineStock(tx, {
        formularyDrugId: order.formularyDrug!.id,
        quantity,
        actorId: actor.id,
        fillId: order.pharmacyFill!.id,
      });
      const claimed = await tx.pharmacyFill.updateMany({
        where: { id: order.pharmacyFill!.id, status: "VERIFIED" },
        data: { status: "DISPENSED", quantity, dispensedById: actor.id, dispensedAt },
      });
      if (claimed.count !== 1) {
        throw new PharmacyRuleError("This order is not waiting to be dispensed.");
      }
      await tx.order.update({ where: { id: order.id }, data: { status: "COMPLETED" } });
      const posted = await postDrugCharge(tx, {
        patientId: order.patientId,
        encounterId: order.encounterId,
        orderId: order.id,
        fillId: order.pharmacyFill!.id,
        formularyDrugId: order.formularyDrug!.id,
        description: `${order.formularyDrug!.genericName} ${order.formularyDrug!.strength} ${order.formularyDrug!.form} x ${quantity}`,
        quantity,
        unitPrice: order.formularyDrug!.unitPrice,
      });
      if (doses.length > 0) {
        await tx.marDose.createMany({
          data: doses.map((scheduledAt) => ({ orderId: order.id, scheduledAt })),
        });
      }
      return { charge: posted.charge, createdInvoice: posted.createdInvoice, stockGroupId: issued.groupId };
    });
    await advanceVisitResults(order.encounterId, actor.id);
    await logAction({
      userId: actor.id,
      action: "UPDATE",
      entity: "PharmacyFill",
      entityId: order.pharmacyFill.id,
      details: { orderId: order.id, patientId: order.patientId, status: "DISPENSED", quantity, drugId: order.formularyDrug.id },
    });
    await logAction({
      userId: actor.id,
      action: "CREATE",
      entity: "StockMovement",
      entityId: saved.stockGroupId,
      details: { type: "ISSUE", quantity, referenceType: "pharmacy_dispense", referenceId: order.pharmacyFill.id },
    });
    await logAction({
      userId: actor.id,
      action: "CREATE",
      entity: "Charge",
      entityId: saved.charge.id,
      details: {
        patientId: order.patientId,
        amount: saved.charge.amount,
        serviceCode: saved.charge.serviceCode,
        source: saved.charge.category,
      },
    });
    if (saved.createdInvoice) {
      await logAction({
        userId: actor.id,
        action: "CREATE",
        entity: "Invoice",
        entityId: saved.createdInvoice.id,
        details: { number: saved.createdInvoice.number },
      });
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

export async function recordDose(actor: Actor, input: { doseId: string; givenAt: string }) {
  if (!canRecordAdministration(actor.role)) {
    return { error: "A nurse records the dose." };
  }
  const givenAt = parseLocalInput(input.givenAt);
  if (!givenAt) {
    return { error: "Enter the time the dose was given." };
  }
  const now = new Date();
  if (givenAt.getTime() > now.getTime() + 15 * 60 * 1000) {
    return { error: "The administration time cannot be in the future." };
  }
  const dose = await prisma.marDose.findUnique({
    where: { id: input.doseId },
    include: { order: { select: { id: true, patientId: true, encounterId: true, encounter: { select: { type: true } } } } },
  });
  if (!dose || dose.order.encounter.type !== "INPATIENT") {
    return { error: "This dose is no longer on the record." };
  }
  if (dose.givenAt) {
    return { error: "This dose is already recorded." };
  }
  if (givenAt.getTime() + 7 * 24 * 60 * 60 * 1000 < dose.scheduledAt.getTime()) {
    return { error: "That time is too far before the scheduled dose." };
  }
  const saved = await prisma.marDose.updateMany({
    where: { id: dose.id, givenAt: null },
    data: { givenAt, givenById: actor.id },
  });
  if (saved.count !== 1) {
    return { error: "This dose is already recorded." };
  }
  const admission = await prisma.admission.findFirst({
    where: { encounterId: dose.order.encounterId },
    select: { id: true },
  });
  if (admission) {
    await recordStep({ workflow: "inpatient", subjectId: admission.id, to: "mar", userId: actor.id });
  }
  await logAction({
    userId: actor.id,
    action: "UPDATE",
    entity: "MarDose",
    entityId: dose.id,
    details: { orderId: dose.order.id, patientId: dose.order.patientId, change: "given" },
  });
  return { ok: true as const };
}
