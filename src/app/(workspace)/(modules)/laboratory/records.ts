import { logAction } from "@/lib/audit";
import { advanceVisitResults, recordStep } from "@/lib/workflows/record";
import { ruleEnabled } from "@/lib/cdss/facts";
import type { AppRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { InventoryStockError, consumeLabReagent } from "../inventory/stock";
import { canCollectSpecimen, canEnterResult, canVerifyResult } from "./access";
import { isCritical, type ResultFlagName } from "./labels";
import { ageGroupFor, flagValue, referenceFor } from "./range";

type Actor = { id: string; role: AppRole };

class LabRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LabRuleError";
  }
}

function ruled(error: unknown) {
  if (error instanceof LabRuleError) {
    return { error: error.message };
  }
  return null;
}

async function labOrder(orderId: string) {
  return prisma.order.findFirst({
    where: { id: orderId, type: "LAB" },
    include: {
      patient: { select: { id: true, fullName: true, mrn: true, sex: true, dateOfBirth: true } },
      labTest: { include: { ranges: true } },
      specimen: true,
      labResult: true,
      orderedBy: { select: { id: true } },
    },
  });
}

export async function collectSpecimen(actor: Actor, orderId: string) {
  if (!canCollectSpecimen(actor.role)) {
    return { error: "A laboratory technician collects the specimen." };
  }
  const order = await labOrder(orderId);
  if (!order || !order.labTest) {
    return { error: "This lab order is no longer available." };
  }
  if (order.status === "CANCELLED") {
    return { error: "This order was cancelled." };
  }
  if (order.specimen) {
    return { error: "A specimen is already recorded for this order." };
  }
  const collectedAt = new Date();
  try {
    const specimen = await prisma.$transaction(async (tx) => {
      const claimed = await tx.order.updateMany({
        where: { id: order.id, type: "LAB", status: "ORDERED" },
        data: { status: "IN_PROGRESS" },
      });
      if (claimed.count !== 1) {
        throw new LabRuleError("This order is not waiting for a specimen.");
      }
      const latest = await tx.specimen.findFirst({
        orderBy: { accessionNumber: "desc" },
        select: { accessionNumber: true },
      });
      const sequence = latest ? Number(latest.accessionNumber.replace(/\D/g, "")) + 1 : 1;
      const accessionNumber = `ACC-${String(sequence).padStart(6, "0")}`;
      return tx.specimen.create({
        data: {
          accessionNumber,
          orderId: order.id,
          collectedAt,
          collectedById: actor.id,
        },
      });
    });
    await recordStep({ workflow: "lab", subjectId: order.id, to: "collected", userId: actor.id });
    await logAction({
      userId: actor.id,
      action: "CREATE",
      entity: "Specimen",
      entityId: specimen.id,
      details: { orderId: order.id, accessionNumber: specimen.accessionNumber },
    });
    return { ok: true as const, specimenId: specimen.id };
  } catch (error) {
    const known = ruled(error);
    if (known) {
      return known;
    }
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return { error: "The accession number was taken. Collect the specimen again." };
    }
    throw error;
  }
}

export async function saveResult(
  actor: Actor,
  input: { orderId: string; value: string; unit: string; comment: string },
) {
  if (!canEnterResult(actor.role)) {
    return { error: "A laboratory technician enters the result." };
  }
  const value = Number(input.value);
  if (!Number.isFinite(value)) {
    return { error: "Enter a numeric result." };
  }
  const unit = input.unit.trim();
  if (!unit || unit.length > 40) {
    return { error: "Enter the result unit." };
  }
  const comment = input.comment.trim();
  if (comment.length > 500) {
    return { error: "Keep the technician comment under 500 characters." };
  }
  const order = await labOrder(input.orderId);
  if (!order || !order.labTest || !order.specimen) {
    return { error: "Collect a specimen before entering the result." };
  }
  if (order.labResult?.releasedAt) {
    return { error: "This result has already been released." };
  }
  if (order.status !== "IN_PROGRESS") {
    return { error: "This order is not open for a result." };
  }
  const range = referenceFor(order.labTest.ranges, order.patient.sex, ageGroupFor(order.patient.dateOfBirth));
  if (!range) {
    return { error: "This test has no reference range for the patient's age group." };
  }
  const flag = flagValue(value, range.low, range.high);
  const labTestId = order.labTest.id;
  let saved;
  let consumed: { groupId: string } | null = null;
  try {
    if (order.labResult) {
      saved = await prisma.labResult.update({
        where: { id: order.labResult.id },
        data: {
          value,
          unit,
          referenceLow: range.low,
          referenceHigh: range.high,
          flag,
          comment,
          enteredById: actor.id,
          enteredAt: new Date(),
        },
      });
    } else {
      const created = await prisma.$transaction(async (tx) => {
        const result = await tx.labResult.create({
          data: {
            orderId: order.id,
            specimenId: order.specimen!.id,
            value,
            unit,
            referenceLow: range.low,
            referenceHigh: range.high,
            flag,
            comment,
            enteredById: actor.id,
          },
        });
        const stock = await consumeLabReagent(tx, { labTestId, actorId: actor.id, orderId: order.id });
        return { result, stock };
      });
      saved = created.result;
      consumed = created.stock;
    }
  } catch (error) {
    if (error instanceof InventoryStockError) {
      return { error: error.message };
    }
    throw error;
  }
  if (!order.labResult) {
    await recordStep({ workflow: "lab", subjectId: order.id, to: "resulted", userId: actor.id });
  }
  await logAction({
    userId: actor.id,
    action: order.labResult ? "UPDATE" : "CREATE",
    entity: "LabResult",
    entityId: saved.id,
    details: { orderId: order.id, flag },
  });
  if (consumed) {
    await logAction({
      userId: actor.id,
      action: "CREATE",
      entity: "StockMovement",
      entityId: consumed.groupId,
      details: { type: "ISSUE", referenceType: "lab_result", referenceId: order.id },
    });
  }
  return { ok: true as const, flag };
}

export async function verifyResult(actor: Actor, orderId: string) {
  if (!canVerifyResult(actor.role)) {
    return { error: "A pathologist verifies the result." };
  }
  const order = await labOrder(orderId);
  if (!order?.labResult || !order.labTest) {
    return { error: "Enter a result before verification." };
  }
  if (order.labResult.releasedAt) {
    return { error: "This result has already been released." };
  }
  if (order.labResult.enteredById === actor.id) {
    return { error: "A different user verifies the result." };
  }
  const releasedAt = new Date();
  const turnaroundMinutes = Math.max(0, Math.round((releasedAt.getTime() - order.orderedAt.getTime()) / 60_000));
  const flag = order.labResult.flag as ResultFlagName;
  await prisma.$transaction(async (tx) => {
    await tx.labResult.update({
      where: { id: order.labResult!.id },
      data: {
        verifiedById: actor.id,
        verifiedAt: releasedAt,
        releasedAt,
        turnaroundMinutes,
      },
    });
    await tx.order.update({
      where: { id: order.id },
      data: { status: "COMPLETED" },
    });
    if (isCritical(flag)) {
      await tx.notification.create({
        data: {
          userId: order.orderedById,
          orderId: order.id,
          kind: "CRITICAL_LAB",
          body: `${order.labTest!.name} (${order.labTest!.code}) is ${flag === "CRITICAL_HIGH" ? "critical high" : "critical low"} at ${order.labResult!.value} ${order.labResult!.unit}. ${order.patient.mrn}.`,
        },
      });
    }
  });
  await recordStep({ workflow: "lab", subjectId: order.id, to: "verified", userId: actor.id });
  await advanceVisitResults(order.encounterId, actor.id);
  await logAction({
    userId: actor.id,
    action: "UPDATE",
    entity: "LabResult",
    entityId: order.labResult.id,
    details: { orderId: order.id, status: "RELEASED", flag, turnaroundMinutes },
  });
  if (isCritical(flag)) {
    await logAction({
      userId: actor.id,
      action: "CREATE",
      entity: "Notification",
      entityId: order.id,
      details: { orderId: order.id, userId: order.orderedById },
    });
    if (await ruleEnabled("critical-lab")) {
      await logAction({
        userId: actor.id,
        action: "CREATE",
        entity: "CdssAlert",
        entityId: order.labResult.id,
        details: { ruleId: "critical-lab", patientId: order.patient.id, orderId: order.id, flag },
      });
    }
  }
  return { ok: true as const, turnaroundMinutes };
}
