import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export async function recordRevision(input: {
  patientId: string;
  encounterId?: string;
  entity: string;
  entityId: string;
  editorId: string;
  change: "update" | "removed" | "restored";
  before: Prisma.InputJsonValue;
}) {
  await prisma.emrRevision.create({
    data: {
      patientId: input.patientId,
      encounterId: input.encounterId ?? "",
      entity: input.entity,
      entityId: input.entityId,
      editorId: input.editorId,
      change: input.change,
      before: input.before,
    },
  });
}

export async function withdrawDiagnosis(input: {
  diagnosis: { id: string; code: string; encounterId: string };
  patientId: string;
  editorId: string;
}) {
  const now = new Date();
  await recordRevision({
    patientId: input.patientId,
    encounterId: input.diagnosis.encounterId,
    entity: "Diagnosis",
    entityId: input.diagnosis.id,
    editorId: input.editorId,
    change: "removed",
    before: { code: input.diagnosis.code },
  });
  await prisma.diagnosis.update({ where: { id: input.diagnosis.id }, data: { deletedAt: now } });
  await prisma.caseReport.updateMany({
    where: { diagnosisId: input.diagnosis.id, deletedAt: null },
    data: { deletedAt: now },
  });
}

export async function restoreDiagnosis(input: {
  diagnosis: { id: string; code: string; encounterId: string };
  patientId: string;
  editorId: string;
}) {
  await prisma.diagnosis.update({ where: { id: input.diagnosis.id }, data: { deletedAt: null } });
  await prisma.caseReport.updateMany({
    where: { diagnosisId: input.diagnosis.id },
    data: { deletedAt: null },
  });
  await recordRevision({
    patientId: input.patientId,
    encounterId: input.diagnosis.encounterId,
    entity: "Diagnosis",
    entityId: input.diagnosis.id,
    editorId: input.editorId,
    change: "restored",
    before: { code: input.diagnosis.code },
  });
}
