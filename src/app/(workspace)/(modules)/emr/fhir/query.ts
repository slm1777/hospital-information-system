import { prisma } from "@/lib/prisma";
import type { FhirType } from "./resources";

const vitalSuffix = "(temp|hr|rr|bp|spo2|weight|height|bmi)";

export async function patientIdFor(type: FhirType, id: string) {
  if (type === "Patient") {
    const row = await prisma.patient.findUnique({ where: { id }, select: { id: true } });
    return row?.id ?? null;
  }
  if (type === "Encounter") {
    const row = await prisma.encounter.findUnique({ where: { id }, select: { patientId: true } });
    return row?.patientId ?? null;
  }
  if (type === "Condition" && id.startsWith("condition-")) {
    const row = await prisma.diagnosis.findUnique({
      where: { id: id.slice("condition-".length) },
      select: { deletedAt: true, encounter: { select: { patientId: true } } },
    });
    return row && !row.deletedAt ? row.encounter.patientId : null;
  }
  if (type === "Condition" && id.startsWith("problem-")) {
    const row = await prisma.problem.findUnique({ where: { id: id.slice("problem-".length) }, select: { patientId: true, deletedAt: true } });
    return row && !row.deletedAt ? row.patientId : null;
  }
  if (type === "Observation") {
    const vital = id.match(new RegExp(`^vital-(.+)-${vitalSuffix}$`));
    if (vital) {
      const row = await prisma.encounter.findUnique({ where: { id: vital[1] }, select: { patientId: true } });
      return row?.patientId ?? null;
    }
    if (id.startsWith("lab-")) {
      const row = await prisma.labResult.findUnique({
        where: { id: id.slice("lab-".length) },
        select: { releasedAt: true, order: { select: { patientId: true } } },
      });
      return row?.releasedAt ? row.order.patientId : null;
    }
    return null;
  }
  if (type === "MedicationRequest" && id.startsWith("med-")) {
    const row = await prisma.medication.findUnique({ where: { id: id.slice("med-".length) }, select: { patientId: true, deletedAt: true } });
    return row && !row.deletedAt ? row.patientId : null;
  }
  if (type === "MedicationRequest" && id.startsWith("order-")) {
    const row = await prisma.order.findUnique({ where: { id: id.slice("order-".length) }, select: { patientId: true, type: true, status: true } });
    return row && row.type === "MEDICATION" && row.status !== "CANCELLED" ? row.patientId : null;
  }
  if (type === "AllergyIntolerance") {
    const row = await prisma.allergy.findUnique({ where: { id }, select: { patientId: true, deletedAt: true } });
    return row && !row.deletedAt ? row.patientId : null;
  }
  if (type === "Immunization") {
    const row = await prisma.immunization.findUnique({ where: { id }, select: { patientId: true, deletedAt: true } });
    return row && !row.deletedAt ? row.patientId : null;
  }
  if (type === "DiagnosticReport" && id.startsWith("lab-report-")) {
    const row = await prisma.labResult.findUnique({
      where: { id: id.slice("lab-report-".length) },
      select: { releasedAt: true, order: { select: { patientId: true } } },
    });
    return row?.releasedAt ? row.order.patientId : null;
  }
  if (type === "DiagnosticReport" && id.startsWith("rad-report-")) {
    const row = await prisma.radiologyReport.findUnique({
      where: { id: id.slice("rad-report-".length) },
      select: { state: true, study: { select: { order: { select: { patientId: true } } } } },
    });
    return row?.state === "FINAL" ? row.study.order.patientId : null;
  }
  if (type === "ImagingStudy") {
    const row = await prisma.pacsStudy.findUnique({ where: { id }, select: { patientId: true } });
    return row?.patientId ?? null;
  }
  return null;
}
