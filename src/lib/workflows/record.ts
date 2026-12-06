import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { inpatientEdges } from "./inpatient";
import { labEdges } from "./lab";
import { allowed, type Edge } from "./machine";
import { outpatientEdges } from "./outpatient";
import { radiologyEdges } from "./radiology";

export class WorkflowError extends Error {
  constructor(message = "Complete the previous step first.") {
    super(message);
    this.name = "WorkflowError";
  }
}

const reviewEdges: readonly Edge[] = [{ from: "", to: "reviewed" }];

const machines = {
  outpatient: outpatientEdges,
  inpatient: inpatientEdges,
  lab: labEdges,
  radiology: radiologyEdges,
  review: reviewEdges,
} as const;

export type WorkflowName = keyof typeof machines;

type Db = Prisma.TransactionClient | PrismaClient;

export async function recordStep(input: {
  db?: Db;
  workflow: WorkflowName;
  subjectId: string;
  to: string;
  userId: string;
}) {
  const db = input.db ?? prisma;
  const existing = await db.workflowEvent.findFirst({
    where: { workflow: input.workflow, subjectId: input.subjectId, toStatus: input.to },
  });
  if (existing) {
    return existing;
  }
  const prior = await db.workflowEvent.findMany({
    where: { workflow: input.workflow, subjectId: input.subjectId },
    select: { toStatus: true },
  });
  const done = new Set(prior.map((row) => row.toStatus));
  const edge = machines[input.workflow].find(
    (item) => item.to === input.to && (item.from === "" ? done.size === 0 : done.has(item.from)),
  );
  if (!edge || !allowed(machines[input.workflow], done, input.to)) {
    throw new WorkflowError();
  }
  return db.workflowEvent.create({
    data: {
      workflow: input.workflow,
      subjectId: input.subjectId,
      fromStatus: edge.from,
      toStatus: input.to,
      userId: input.userId,
    },
  });
}

export async function recordVisitPaymentIfPaid(encounterId: string | null, userId: string) {
  if (!encounterId) {
    return;
  }
  const appointment = await prisma.appointment.findFirst({
    where: { encounterId },
    select: { id: true },
  });
  if (!appointment) {
    return;
  }
  const [billed, invoice] = await Promise.all([
    prisma.workflowEvent.findFirst({
      where: { workflow: "outpatient", subjectId: appointment.id, toStatus: "billing" },
      select: { id: true },
    }),
    prisma.invoice.findFirst({
      where: { encounterId },
      select: { payments: { select: { kind: true } } },
    }),
  ]);
  if (!billed || !invoice?.payments.some((payment) => payment.kind === "PAYMENT")) {
    return;
  }
  await recordStep({ workflow: "outpatient", subjectId: appointment.id, to: "payment", userId });
}

export async function advanceVisitResults(encounterId: string, userId: string) {
  const appointment = await prisma.appointment.findFirst({
    where: { encounterId },
    select: { id: true },
  });
  if (!appointment) {
    return;
  }
  const [open, ordered] = await Promise.all([
    prisma.order.count({ where: { encounterId, status: { notIn: ["COMPLETED", "CANCELLED"] } } }),
    prisma.workflowEvent.findFirst({
      where: { workflow: "outpatient", subjectId: appointment.id, toStatus: "orders" },
      select: { id: true },
    }),
  ]);
  if (open > 0 || !ordered) {
    return;
  }
  await recordStep({ workflow: "outpatient", subjectId: appointment.id, to: "results", userId });
}

export function workflowMessage(error: unknown) {
  return error instanceof WorkflowError ? error.message : null;
}
