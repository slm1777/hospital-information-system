import { logAction } from "@/lib/audit";
import { advanceVisitResults, recordStep } from "@/lib/workflows/record";
import { blocksOrder, orderTriggers } from "@/lib/cdss/engine";
import { evaluatePatient } from "@/lib/cdss/facts";
import type { AppRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { isMedicationFrequency } from "../pharmacy/schedule";
import { canPlaceOrder } from "./access";
import { voidOrderCharge } from "../billing/post";
import { prepareOrderCharge } from "./billing";
import type { OrderPriorityName, OrderTypeName } from "./labels";
import { catalogOrderFields, firstIssue, medicationFields, orderPriorities, orderTypes } from "./schema";

type Actor = { id: string; role: AppRole };

function isType(value: string): value is OrderTypeName {
  return orderTypes.includes(value as OrderTypeName);
}

function isPriority(value: string): value is OrderPriorityName {
  return orderPriorities.includes(value as OrderPriorityName);
}

export async function placeOrder(
  actor: Actor,
  input: {
    patientId: string;
    encounterId: string;
    type: string;
    priority: string;
    clinicalNotes: string;
    labTestId: string;
    radiologyExamId: string;
    medicationName: string;
    dose: string;
    route: string;
    frequency: string;
    formularyDrugId: string;
    overrides?: { key: string; reason: string }[];
  },
) {
  if (!canPlaceOrder(actor.role)) {
    return { error: "A doctor places the order." };
  }
  if (!isType(input.type)) {
    return { error: "Choose lab, radiology, or medication." };
  }
  const orderType = input.type;
  if (!isPriority(input.priority)) {
    return { error: "Choose a priority." };
  }

  const encounter = await prisma.encounter.findFirst({
    where: { id: input.encounterId, patientId: input.patientId },
    select: { id: true, patientId: true, doctorId: true },
  });
  if (!encounter) {
    return { error: "This encounter is no longer available." };
  }

  const notes = catalogOrderFields.safeParse({
    clinicalNotes: input.clinicalNotes,
    priority: input.priority,
  });
  if (!notes.success) {
    return { error: firstIssue(notes.error) };
  }

  let labTestId: string | null = null;
  let radiologyExamId: string | null = null;
  let formularyDrugId: string | null = null;
  let medicationName = "";
  let dose = "";
  let route = "";
  let frequency = "";
  let amount: number | null = null;
  let itemCode = "";

  if (input.type === "LAB") {
    const test = await prisma.labTest.findUnique({ where: { id: input.labTestId } });
    if (!test) {
      return { error: "Choose a lab test." };
    }
    labTestId = test.id;
    amount = test.price;
    itemCode = test.code;
  } else if (input.type === "RADIOLOGY") {
    const exam = await prisma.radiologyExam.findUnique({ where: { id: input.radiologyExamId } });
    if (!exam) {
      return { error: "Choose a radiology exam." };
    }
    radiologyExamId = exam.id;
    amount = exam.price;
    itemCode = `${exam.modality}:${exam.name}`;
  } else {
    const drug = await prisma.formularyDrug.findUnique({ where: { id: input.formularyDrugId } });
    if (!drug) {
      return { error: "Choose a medicine from the formulary." };
    }
    if (!isMedicationFrequency(input.frequency)) {
      return { error: "Choose a frequency." };
    }
    const medication = medicationFields.safeParse({ ...input, medicationName: drug.genericName });
    if (!medication.success) {
      return { error: firstIssue(medication.error) };
    }
    formularyDrugId = drug.id;
    medicationName = drug.genericName;
    dose = medication.data.dose;
    route = medication.data.route;
    frequency = medication.data.frequency;
    itemCode = drug.genericName;
  }

  const alerts = await evaluatePatient(encounter.patientId, orderTriggers(input.type), {
    medication: input.type === "MEDICATION" ? { name: medicationName, dose } : undefined,
  });
  const blocking = alerts.filter(blocksOrder);
  if (blocking.length > 0) {
    const reasons = new Map((input.overrides ?? []).map((item) => [item.key, item.reason.trim()]));
    const attempted = (input.overrides ?? []).length > 0;
    const invalid = blocking.find((alert) => {
      const reason = reasons.get(alert.key) ?? "";
      return reason.length < 3 || reason.length > 500;
    });
    if (invalid) {
      return {
        alerts: blocking,
        ...(attempted ? { error: "Enter a reason for each alert. Keep each reason under 500 characters." } : {}),
      };
    }
  }

  const orderedById = actor.role === "DOCTOR" ? actor.id : encounter.doctorId;
  const reasons = new Map((input.overrides ?? []).map((item) => [item.key, item.reason.trim()]));
  const saved = await prisma.$transaction(async (tx) => {
    const created = await tx.order.create({
      data: {
        patientId: encounter.patientId,
        encounterId: encounter.id,
        orderedById,
        type: orderType,
        priority: notes.data.priority,
        clinicalNotes: notes.data.clinicalNotes,
        labTestId,
        radiologyExamId,
        medicationName,
        dose,
        route,
        frequency,
        formularyDrugId,
      },
    });
    const overrides = [];
    for (const alert of blocking) {
      overrides.push(
        await tx.cdssOverride.create({
          data: {
            ruleId: alert.ruleId,
            patientId: created.patientId,
            userId: actor.id,
            orderId: created.id,
            severity: alert.severity,
            reason: reasons.get(alert.key) ?? "",
          },
        }),
      );
    }
    return { order: created, overrides };
  });
  const order = saved.order;
  const charge = await prepareOrderCharge(actor.id, {
    orderId: order.id,
    patientId: order.patientId,
    encounterId: order.encounterId,
    amount,
    itemCode,
  });
  if (!charge.pending) {
    return { error: "The billing hook did not accept this order." };
  }
  await logAction({
    userId: actor.id,
    action: "CREATE",
    entity: "Order",
    entityId: order.id,
    details: {
      patientId: order.patientId,
      encounterId: order.encounterId,
      type: order.type,
      priority: order.priority,
      ...(labTestId ? { labTestId } : {}),
      ...(radiologyExamId ? { radiologyExamId } : {}),
      ...(formularyDrugId ? { formularyDrugId } : {}),
    },
  });
  for (const override of saved.overrides) {
    await logAction({
      userId: actor.id,
      action: "CREATE",
      entity: "CdssOverride",
      entityId: override.id,
      details: {
        ruleId: override.ruleId,
        patientId: override.patientId,
        orderId: override.orderId,
        severity: override.severity,
      },
    });
  }
  if (order.type === "LAB") {
    await recordStep({ workflow: "lab", subjectId: order.id, to: "ordered", userId: actor.id });
  }
  if (order.type === "RADIOLOGY") {
    await recordStep({ workflow: "radiology", subjectId: order.id, to: "ordered", userId: actor.id });
  }
  const [appointment, admission] = await Promise.all([
    prisma.appointment.findFirst({ where: { encounterId: order.encounterId }, select: { id: true } }),
    prisma.admission.findFirst({ where: { encounterId: order.encounterId }, select: { id: true } }),
  ]);
  if (appointment) {
    await recordStep({ workflow: "outpatient", subjectId: appointment.id, to: "orders", userId: actor.id });
  }
  if (admission) {
    await recordStep({ workflow: "inpatient", subjectId: admission.id, to: "orders", userId: actor.id });
  }
  return { ok: true as const, orderId: order.id };
}

export async function cancelOrder(actor: Actor, orderId: string) {
  if (!canPlaceOrder(actor.role)) {
    return { error: "A doctor cancels the order." };
  }
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) {
    return { error: "This order is no longer available." };
  }
  if (order.status !== "ORDERED") {
    return { error: "Only an ordered request can be cancelled." };
  }
  if (order.type === "LAB") {
    await recordStep({ workflow: "lab", subjectId: order.id, to: "cancelled", userId: actor.id });
  }
  if (order.type === "RADIOLOGY") {
    await recordStep({ workflow: "radiology", subjectId: order.id, to: "cancelled", userId: actor.id });
  }
  await prisma.order.update({
    where: { id: order.id },
    data: { status: "CANCELLED" },
  });
  await advanceVisitResults(order.encounterId, actor.id);
  await logAction({
    userId: actor.id,
    action: "UPDATE",
    entity: "Order",
    entityId: order.id,
    details: { status: "CANCELLED", patientId: order.patientId },
  });
  if (order.type === "LAB" || order.type === "RADIOLOGY") {
    await voidOrderCharge(actor.id, order.id);
  }
  return { ok: true as const };
}
