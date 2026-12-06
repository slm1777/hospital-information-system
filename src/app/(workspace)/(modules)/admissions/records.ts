import { Prisma } from "@prisma/client";
import { logAction } from "@/lib/audit";
import { invoiceTotals } from "../billing/money";
import { logCharges, postBedCharges } from "../billing/post";
import type { AppRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { recordStep, WorkflowError } from "@/lib/workflows/record";
import { canAdmit, canDischarge, canReleaseBed, canTransfer } from "./access";
import { diagnosisField, dischargeSummary, firstIssue } from "./schema";
import { endOfLocalDay, startOfLocalDay } from "./time";

type Actor = { id: string; role: AppRole };

class AdmissionRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AdmissionRuleError";
  }
}

function ruled(error: unknown) {
  if (error instanceof AdmissionRuleError) {
    return { error: error.message };
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    return { error: "This patient already has an open admission." };
  }
  return null;
}

function visitDateFor(when: Date) {
  return new Date(Date.UTC(when.getFullYear(), when.getMonth(), when.getDate()));
}

export async function admitPatient(
  actor: Actor,
  input: { patientId: string; doctorId: string; bedId: string; diagnosis: string },
) {
  if (!canAdmit(actor.role)) {
    return { error: "Reception, nursing, or a doctor admits the patient." };
  }
  const diagnosis = diagnosisField.safeParse(input.diagnosis);
  if (!diagnosis.success) {
    return { error: firstIssue(diagnosis.error) };
  }

  const [patient, doctor, bed] = await Promise.all([
    prisma.patient.findUnique({ where: { id: input.patientId }, select: { id: true } }),
    prisma.user.findFirst({
      where: { id: input.doctorId, role: "DOCTOR", active: true },
      select: { id: true },
    }),
    prisma.bed.findUnique({ where: { id: input.bedId }, select: { id: true, status: true } }),
  ]);
  if (!patient) {
    return { error: "Choose a patient from the list." };
  }
  if (!doctor) {
    return { error: "Choose an active admitting doctor." };
  }
  if (!bed || bed.status !== "AVAILABLE") {
    return { error: "That bed is no longer available." };
  }

  const admittedAt = new Date();
  try {
    const admission = await prisma.$transaction(async (tx) => {
      const open = await tx.admission.findFirst({
        where: { patientId: patient.id, status: "ADMITTED" },
        select: { id: true },
      });
      if (open) {
        throw new AdmissionRuleError("This patient already has an open admission.");
      }
      const claimed = await tx.bed.updateMany({
        where: { id: bed.id, status: "AVAILABLE" },
        data: { status: "OCCUPIED" },
      });
      if (claimed.count !== 1) {
        throw new AdmissionRuleError("That bed is no longer available.");
      }
      const encounter = await tx.encounter.create({
        data: {
          patientId: patient.id,
          doctorId: doctor.id,
          visitDate: visitDateFor(admittedAt),
          type: "INPATIENT",
          chiefComplaint: diagnosis.data,
        },
      });
      const created = await tx.admission.create({
        data: {
          patientId: patient.id,
          doctorId: doctor.id,
          diagnosis: diagnosis.data,
          bedId: bed.id,
          encounterId: encounter.id,
          status: "ADMITTED",
          activeKey: patient.id,
          admittedAt,
          stays: { create: { bedId: bed.id, startedAt: admittedAt } },
        },
      });
      return { admission: created, encounterId: encounter.id };
    });
    await recordStep({ workflow: "inpatient", subjectId: admission.admission.id, to: "admitted", userId: actor.id });
    await recordStep({ workflow: "inpatient", subjectId: admission.admission.id, to: "bed", userId: actor.id });
    await logAction({
      userId: actor.id,
      action: "CREATE",
      entity: "Admission",
      entityId: admission.admission.id,
      details: { patientId: patient.id, doctorId: doctor.id, bedId: bed.id },
    });
    await logAction({
      userId: actor.id,
      action: "CREATE",
      entity: "Encounter",
      entityId: admission.encounterId,
      details: { admissionId: admission.admission.id, patientId: patient.id },
    });
    return { ok: true as const, admissionId: admission.admission.id, encounterId: admission.encounterId };
  } catch (error) {
    const known = ruled(error);
    if (known) {
      return known;
    }
    throw error;
  }
}

export async function transferAdmission(actor: Actor, input: { admissionId: string; bedId: string }) {
  if (!canTransfer(actor.role)) {
    return { error: "Reception, nursing, or a doctor transfers the patient." };
  }
  try {
    const moved = await prisma.$transaction(async (tx) => {
      const admission = await tx.admission.findUnique({ where: { id: input.admissionId } });
      if (!admission || admission.status !== "ADMITTED") {
        throw new AdmissionRuleError("This admission is no longer open.");
      }
      if (admission.bedId === input.bedId) {
        throw new AdmissionRuleError("Choose a different bed.");
      }
      const claimed = await tx.bed.updateMany({
        where: { id: input.bedId, status: "AVAILABLE" },
        data: { status: "OCCUPIED" },
      });
      if (claimed.count !== 1) {
        throw new AdmissionRuleError("That bed is no longer available.");
      }
      const now = new Date();
      await tx.bed.updateMany({
        where: { id: admission.bedId, status: "OCCUPIED" },
        data: { status: "CLEANING" },
      });
      await tx.bedStay.updateMany({
        where: { admissionId: admission.id, endedAt: null },
        data: { endedAt: now },
      });
      await tx.admission.update({
        where: { id: admission.id },
        data: { bedId: input.bedId },
      });
      await tx.bedStay.create({
        data: { admissionId: admission.id, bedId: input.bedId, startedAt: now },
      });
      const billed = await postBedCharges(tx, admission.id);
      return {
        fromBedId: admission.bedId,
        patientId: admission.patientId,
        charges: billed.charges,
        createdInvoice: billed.createdInvoice,
      };
    });
    await logAction({
      userId: actor.id,
      action: "UPDATE",
      entity: "Admission",
      entityId: input.admissionId,
      details: { fromBedId: moved.fromBedId, toBedId: input.bedId, patientId: moved.patientId },
    });
    await logCharges(actor.id, moved.charges, moved.createdInvoice);
    return { ok: true as const };
  } catch (error) {
    const known = ruled(error);
    if (known) {
      return known;
    }
    throw error;
  }
}

export async function dischargeAdmission(
  actor: Actor,
  input: {
    admissionId: string;
    dischargeDiagnosis: string;
    treatmentGiven: string;
    dischargeMedications: string;
    followUp: string;
  },
) {
  if (!canDischarge(actor.role)) {
    return { error: "Reception, nursing, or a doctor writes the discharge summary." };
  }
  const summary = dischargeSummary.safeParse(input);
  if (!summary.success) {
    return { error: firstIssue(summary.error) };
  }
  try {
    const closed = await prisma.$transaction(async (tx) => {
      const admission = await tx.admission.findUnique({ where: { id: input.admissionId } });
      if (!admission || admission.status !== "ADMITTED") {
        throw new AdmissionRuleError("This admission is no longer open.");
      }
      const medicationOrders = await tx.order.count({
        where: { encounterId: admission.encounterId, type: "MEDICATION", status: { not: "CANCELLED" } },
      });
      if (medicationOrders > 0) {
        const mar = await tx.workflowEvent.findFirst({
          where: { workflow: "inpatient", subjectId: admission.id, toStatus: "mar" },
          select: { id: true },
        });
        if (!mar) {
          throw new AdmissionRuleError("Record a medication dose before discharge.");
        }
      }
      try {
        await recordStep({ db: tx, workflow: "inpatient", subjectId: admission.id, to: "summary", userId: actor.id });
        await recordStep({ db: tx, workflow: "inpatient", subjectId: admission.id, to: "bill", userId: actor.id });
        await recordStep({ db: tx, workflow: "inpatient", subjectId: admission.id, to: "discharged", userId: actor.id });
      } catch (error) {
        if (error instanceof WorkflowError) {
          throw new AdmissionRuleError(error.message);
        }
        throw error;
      }
      const now = new Date();
      await tx.admission.update({
        where: { id: admission.id },
        data: {
          status: "DISCHARGED",
          activeKey: null,
          dischargedAt: now,
          dischargeDiagnosis: summary.data.dischargeDiagnosis,
          treatmentGiven: summary.data.treatmentGiven,
          dischargeMedications: summary.data.dischargeMedications,
          followUp: summary.data.followUp,
        },
      });
      await tx.bedStay.updateMany({
        where: { admissionId: admission.id, endedAt: null },
        data: { endedAt: now },
      });
      await tx.bed.updateMany({
        where: { id: admission.bedId, status: "OCCUPIED" },
        data: { status: "CLEANING" },
      });
      const billed = await postBedCharges(tx, admission.id);
      return {
        patientId: admission.patientId,
        bedId: admission.bedId,
        charges: billed.charges,
        createdInvoice: billed.createdInvoice,
      };
    });
    await logAction({
      userId: actor.id,
      action: "UPDATE",
      entity: "Admission",
      entityId: input.admissionId,
      details: { status: "DISCHARGED", patientId: closed.patientId, bedId: closed.bedId },
    });
    await logCharges(actor.id, closed.charges, closed.createdInvoice);
    const invoice = await prisma.invoice.findUnique({
      where: { admissionId: input.admissionId },
      include: { lines: true, payments: true, payer: true },
    });
    const balance = invoice ? invoiceTotals(invoice).patientBalance : 0;
    return {
      ok: true as const,
      ...(balance > 0.009 ? { warning: `Unpaid balance ${balance.toFixed(2)}. Discharge can continue.` } : {}),
    };
  } catch (error) {
    const known = ruled(error);
    if (known) {
      return known;
    }
    throw error;
  }
}

export async function setBedStatus(
  actor: Actor,
  input: { bedId: string; status: "AVAILABLE" | "MAINTENANCE" },
) {
  if (!canReleaseBed(actor.role)) {
    return { error: "A nurse marks the bed available after cleaning." };
  }
  const bed = await prisma.bed.findUnique({ where: { id: input.bedId } });
  if (!bed) {
    return { error: "That bed is no longer on the board." };
  }
  const allowed =
    input.status === "AVAILABLE"
      ? bed.status === "CLEANING" || bed.status === "MAINTENANCE"
      : bed.status === "AVAILABLE";
  if (!allowed) {
    return { error: "That bed cannot move to the chosen status." };
  }
  await prisma.bed.update({ where: { id: bed.id }, data: { status: input.status } });
  await logAction({
    userId: actor.id,
    action: "UPDATE",
    entity: "Bed",
    entityId: bed.id,
    details: { status: input.status },
  });
  return { ok: true as const };
}

export async function loadCensus() {
  const now = new Date();
  const start = startOfLocalDay(now);
  const end = endOfLocalDay(now);
  const [wards, admissionsToday, dischargesToday, discharged] = await Promise.all([
    prisma.ward.findMany({
      orderBy: { name: "asc" },
      include: {
        department: { select: { name: true } },
        beds: { select: { status: true } },
      },
    }),
    prisma.admission.count({ where: { admittedAt: { gte: start, lte: end } } }),
    prisma.admission.count({ where: { dischargedAt: { gte: start, lte: end } } }),
    prisma.admission.findMany({
      where: { status: "DISCHARGED", dischargedAt: { not: null } },
      select: { admittedAt: true, dischargedAt: true },
    }),
  ]);
  const stayDays = discharged.map((row) => {
    const left = row.dischargedAt?.getTime() ?? row.admittedAt.getTime();
    return (left - row.admittedAt.getTime()) / 86_400_000;
  });
  const averageStayDays =
    stayDays.length === 0 ? null : Math.round((stayDays.reduce((sum, days) => sum + days, 0) / stayDays.length) * 10) / 10;
  return {
    admissionsToday,
    dischargesToday,
    averageStayDays,
    wards: wards.map((ward) => {
      const occupied = ward.beds.filter((bed) => bed.status === "OCCUPIED").length;
      const total = ward.beds.length;
      return {
        id: ward.id,
        name: ward.name,
        department: ward.department.name,
        occupied,
        total,
        occupancy: total === 0 ? 0 : Math.round((occupied / total) * 100),
      };
    }),
  };
}
