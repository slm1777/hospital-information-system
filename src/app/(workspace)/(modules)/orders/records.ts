import { logAction } from "@/lib/audit";
import type { AppRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { canPlaceOrder } from "./access";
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
  },
) {
  if (!canPlaceOrder(actor.role)) {
    return { error: "A doctor places the order." };
  }
  if (!isType(input.type)) {
    return { error: "Choose lab, radiology, or medication." };
  }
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
    const medication = medicationFields.safeParse(input);
    if (!medication.success) {
      return { error: firstIssue(medication.error) };
    }
    medicationName = medication.data.medicationName;
    dose = medication.data.dose;
    route = medication.data.route;
    frequency = medication.data.frequency;
    itemCode = "MEDICATION";
  }

  const orderedById = actor.role === "DOCTOR" ? actor.id : encounter.doctorId;
  const order = await prisma.order.create({
    data: {
      patientId: encounter.patientId,
      encounterId: encounter.id,
      orderedById,
      type: input.type,
      priority: notes.data.priority,
      clinicalNotes: notes.data.clinicalNotes,
      labTestId,
      radiologyExamId,
      medicationName,
      dose,
      route,
      frequency,
    },
  });
  const charge = prepareOrderCharge({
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
      ...(input.type === "MEDICATION" ? { medication: true } : {}),
    },
  });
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
  await prisma.order.update({
    where: { id: order.id },
    data: { status: "CANCELLED" },
  });
  await logAction({
    userId: actor.id,
    action: "UPDATE",
    entity: "Order",
    entityId: order.id,
    details: { status: "CANCELLED", patientId: order.patientId },
  });
  return { ok: true as const };
}
