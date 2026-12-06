import { logAction } from "@/lib/audit";
import { advanceVisitResults, recordStep } from "@/lib/workflows/record";
import type { AppRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { canOperateRadiology, canSignReport } from "./access";
import { modalityLabels } from "./labels";
import { parseSlot } from "./time";

type Actor = { id: string; role: AppRole };

class RadiologyRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RadiologyRuleError";
  }
}

function ruled(error: unknown) {
  if (error instanceof RadiologyRuleError) {
    return { error: error.message };
  }
  return null;
}

async function radiologyOrder(orderId: string) {
  return prisma.order.findFirst({
    where: { id: orderId, type: "RADIOLOGY" },
    include: {
      patient: { select: { id: true, fullName: true, mrn: true } },
      radiologyExam: { include: { template: true } },
      radiologyStudy: { include: { report: true, room: true } },
      orderedBy: { select: { id: true, name: true } },
    },
  });
}

export async function scheduleExam(
  actor: Actor,
  input: { orderId: string; roomId: string; start: string },
) {
  if (!canOperateRadiology(actor.role)) {
    return { error: "A radiologist schedules the exam." };
  }
  const start = parseSlot(input.start);
  if (!start) {
    return { error: "Choose a date and time." };
  }
  const order = await radiologyOrder(input.orderId);
  if (!order?.radiologyExam) {
    return { error: "This radiology order is no longer available." };
  }
  if (order.status === "CANCELLED") {
    return { error: "This order was cancelled." };
  }
  if (order.radiologyStudy || order.status !== "ORDERED") {
    return { error: "This exam is already on the schedule." };
  }
  const room = await prisma.modalityRoom.findUnique({ where: { id: input.roomId } });
  if (!room || room.modality !== order.radiologyExam.modality) {
    return { error: "Choose a room for this modality." };
  }
  const end = new Date(start.getTime() + room.slotMinutes * 60_000);
  try {
    const study = await prisma.$transaction(async (tx) => {
      const clash = await tx.radiologyStudy.findFirst({
        where: {
          roomId: room.id,
          scheduledStart: { lt: end },
          scheduledEnd: { gt: start },
        },
        select: { id: true },
      });
      if (clash) {
        throw new RadiologyRuleError("That room is already booked for this time.");
      }
      const claimed = await tx.order.updateMany({
        where: { id: order.id, type: "RADIOLOGY", status: "ORDERED" },
        data: { status: "IN_PROGRESS" },
      });
      if (claimed.count !== 1) {
        throw new RadiologyRuleError("This exam is already on the schedule.");
      }
      return tx.radiologyStudy.create({
        data: {
          orderId: order.id,
          roomId: room.id,
          status: "SCHEDULED",
          scheduledStart: start,
          scheduledEnd: end,
          scheduledAt: new Date(),
          scheduledById: actor.id,
        },
      });
    });
    await recordStep({ workflow: "radiology", subjectId: order.id, to: "scheduled", userId: actor.id });
    await logAction({
      userId: actor.id,
      action: "CREATE",
      entity: "RadiologyStudy",
      entityId: study.id,
      details: { orderId: order.id, roomId: room.id, status: "SCHEDULED" },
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

export async function markArrived(actor: Actor, orderId: string) {
  if (!canOperateRadiology(actor.role)) {
    return { error: "A radiologist marks the patient arrived." };
  }
  const order = await radiologyOrder(orderId);
  if (!order?.radiologyStudy) {
    return { error: "Schedule the exam before arrival." };
  }
  const updated = await prisma.radiologyStudy.updateMany({
    where: { id: order.radiologyStudy.id, status: "SCHEDULED" },
    data: { status: "ARRIVED", arrivedAt: new Date() },
  });
  if (updated.count !== 1) {
    return { error: "This exam is not waiting for arrival." };
  }
  await recordStep({ workflow: "radiology", subjectId: order.id, to: "arrived", userId: actor.id });
  await logAction({
    userId: actor.id,
    action: "UPDATE",
    entity: "RadiologyStudy",
    entityId: order.radiologyStudy.id,
    details: { orderId: order.id, status: "ARRIVED" },
  });
  return { ok: true as const };
}

export async function markScanned(actor: Actor, orderId: string) {
  if (!canOperateRadiology(actor.role)) {
    return { error: "A radiologist marks the exam scanned." };
  }
  const order = await radiologyOrder(orderId);
  if (!order?.radiologyStudy) {
    return { error: "This exam is not ready to scan." };
  }
  try {
    const pacsKey = await prisma.$transaction(async (tx) => {
      const latest = await tx.radiologyStudy.findFirst({
        where: { pacsKey: { not: null } },
        orderBy: { pacsKey: "desc" },
        select: { pacsKey: true },
      });
      const sequence = latest?.pacsKey ? Number(latest.pacsKey.replace(/\D/g, "")) + 1 : 1;
      const key = `IMG-${String(sequence).padStart(6, "0")}`;
      const updated = await tx.radiologyStudy.updateMany({
        where: { id: order.radiologyStudy!.id, status: "ARRIVED" },
        data: { status: "SCANNED", scannedAt: new Date(), pacsKey: key },
      });
      if (updated.count !== 1) {
        throw new RadiologyRuleError("This exam is not ready to scan.");
      }
      return key;
    });
    await recordStep({ workflow: "radiology", subjectId: order.id, to: "scanned", userId: actor.id });
    await logAction({
      userId: actor.id,
      action: "UPDATE",
      entity: "RadiologyStudy",
      entityId: order.radiologyStudy.id,
      details: { orderId: order.id, status: "SCANNED", pacsKey },
    });
    return { ok: true as const, pacsKey };
  } catch (error) {
    const known = ruled(error);
    if (known) {
      return known;
    }
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return { error: "The image key was taken. Mark the exam scanned again." };
    }
    throw error;
  }
}

function reportText(input: { technique: string; findings: string; impression: string }) {
  const technique = input.technique.trim();
  const findings = input.findings.trim();
  const impression = input.impression.trim();
  if (!technique || !findings || !impression) {
    return { error: "Enter the technique, findings, and impression." };
  }
  if (technique.length > 2000 || findings.length > 2000 || impression.length > 2000) {
    return { error: "Keep each report section under 2000 characters." };
  }
  return { technique, findings, impression };
}

export async function saveReport(
  actor: Actor,
  input: { orderId: string; technique: string; findings: string; impression: string },
) {
  if (!canOperateRadiology(actor.role)) {
    return { error: "A radiologist writes the report." };
  }
  const text = reportText(input);
  if ("error" in text) {
    return text;
  }
  const order = await radiologyOrder(input.orderId);
  const study = order?.radiologyStudy;
  if (!order || !study) {
    return { error: "Scan the patient before writing the report." };
  }
  if (study.report?.state === "FINAL") {
    return { error: "This report is already signed." };
  }
  if (study.status !== "SCANNED" && study.status !== "REPORTED") {
    return { error: "Scan the patient before writing the report." };
  }
  try {
    const saved = study.report
      ? await prisma.radiologyReport.update({
          where: { id: study.report.id },
          data: { ...text, authoredById: actor.id, authoredAt: new Date() },
        })
      : await prisma.$transaction(async (tx) => {
          const claimed = await tx.radiologyStudy.updateMany({
            where: { id: study.id, status: "SCANNED" },
            data: { status: "REPORTED", reportedAt: new Date() },
          });
          if (claimed.count !== 1) {
            throw new RadiologyRuleError("Scan the patient before writing the report.");
          }
          return tx.radiologyReport.create({
            data: { studyId: study.id, ...text, authoredById: actor.id },
          });
        });
    if (!study.report) {
      await recordStep({ workflow: "radiology", subjectId: order.id, to: "reported", userId: actor.id });
    }
    await logAction({
      userId: actor.id,
      action: study.report ? "UPDATE" : "CREATE",
      entity: "RadiologyReport",
      entityId: saved.id,
      details: { orderId: order.id, state: "DRAFT" },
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

export async function signReport(actor: Actor, orderId: string) {
  if (!canSignReport(actor.role)) {
    return { error: "A radiologist signs the report." };
  }
  const order = await radiologyOrder(orderId);
  const study = order?.radiologyStudy;
  const report = study?.report;
  if (!order?.radiologyExam || !study || !report) {
    return { error: "Write the report before signing it." };
  }
  if (report.state === "FINAL") {
    return { error: "This report is already signed." };
  }
  const signedAt = new Date();
  try {
    await prisma.$transaction(async (tx) => {
      const signed = await tx.radiologyReport.updateMany({
        where: { id: report.id, state: "DRAFT" },
        data: { state: "FINAL", signedById: actor.id, signedAt },
      });
      if (signed.count !== 1) {
        throw new RadiologyRuleError("This report is already signed.");
      }
      const delivered = await tx.radiologyStudy.updateMany({
        where: { id: study.id, status: "REPORTED" },
        data: { status: "DELIVERED", deliveredAt: signedAt },
      });
      if (delivered.count !== 1) {
        throw new RadiologyRuleError("This report is not ready to sign.");
      }
      await tx.order.update({
        where: { id: order.id },
        data: { status: "COMPLETED" },
      });
      await tx.notification.create({
        data: {
          userId: order.orderedById,
          orderId: order.id,
          kind: "RADIOLOGY_REPORT",
          body: `${modalityLabels[order.radiologyExam!.modality]} ${order.radiologyExam!.name} report is signed. ${order.patient.mrn}.`,
        },
      });
    });
  } catch (error) {
    const known = ruled(error);
    if (known) {
      return known;
    }
    throw error;
  }
  await recordStep({ workflow: "radiology", subjectId: order.id, to: "delivered", userId: actor.id });
  await advanceVisitResults(order.encounterId, actor.id);
  await logAction({
    userId: actor.id,
    action: "UPDATE",
    entity: "RadiologyReport",
    entityId: report.id,
    details: { orderId: order.id, state: "FINAL" },
  });
  await logAction({
    userId: actor.id,
    action: "CREATE",
    entity: "Notification",
    entityId: order.id,
    details: { orderId: order.id, userId: order.orderedById, kind: "RADIOLOGY_REPORT" },
  });
  return { ok: true as const };
}

export async function logReportEmail(actor: Actor, orderId: string) {
  if (!canOperateRadiology(actor.role)) {
    return { error: "A radiologist logs the report email." };
  }
  const order = await radiologyOrder(orderId);
  const report = order?.radiologyStudy?.report;
  if (!order || !report || report.state !== "FINAL") {
    return { error: "Sign the report before emailing it." };
  }
  if (report.emailedAt) {
    return { error: "This report email is already logged." };
  }
  await prisma.radiologyReport.update({
    where: { id: report.id },
    data: { emailedAt: new Date() },
  });
  await logAction({
    userId: actor.id,
    action: "CREATE",
    entity: "RadiologyEmail",
    entityId: report.id,
    details: { orderId: order.id, userId: order.orderedById },
  });
  return { ok: true as const };
}
