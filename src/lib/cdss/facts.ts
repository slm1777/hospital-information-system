import { prisma } from "@/lib/prisma";
import { drugInteractions } from "./interactions";
import { evaluateCdss } from "./engine";
import type { CdssFacts, CdssTrigger } from "./types";

export async function loadCdssFacts(
  patientId: string,
  options?: {
    vitalsEncounterId?: string;
    medication?: { name: string; dose: string };
    focusCodes?: string[];
    now?: Date;
  },
): Promise<CdssFacts | null> {
  const patient = await prisma.patient.findUnique({
    where: { id: patientId },
    select: { id: true, dateOfBirth: true },
  });
  if (!patient) {
    return null;
  }
  const now = options?.now ?? new Date();
  const [allergies, medications, medicationOrders, immunizations, diagnoses, labOrders, weighted, vitalEncounter, storedInteractions] =
    await Promise.all([
      prisma.allergy.findMany({
        where: { patientId, deletedAt: null },
        select: { allergen: true, type: true },
      }),
      prisma.medication.findMany({
        where: { patientId, status: "ACTIVE", deletedAt: null },
        select: { drug: true },
      }),
      prisma.order.findMany({
        where: { patientId, type: "MEDICATION", status: { not: "CANCELLED" } },
        select: { medicationName: true },
      }),
      prisma.immunization.findMany({
        where: { patientId, deletedAt: null },
        select: { vaccine: true, date: true, doseNumber: true },
      }),
      prisma.diagnosis.findMany({
        where: { deletedAt: null, encounter: { patientId } },
        select: { code: true, createdAt: true },
      }),
      prisma.order.findMany({
        where: { patientId, type: "LAB" },
        select: {
          status: true,
          orderedAt: true,
          labTest: { select: { code: true, name: true } },
          labResult: { select: { id: true, flag: true, value: true, unit: true, releasedAt: true } },
        },
      }),
      prisma.encounter.findFirst({
        where: { patientId, weightKg: { not: null } },
        orderBy: { visitDate: "desc" },
        select: { weightKg: true },
      }),
      options?.vitalsEncounterId
        ? prisma.encounter.findFirst({
            where: { id: options.vitalsEncounterId, patientId },
            select: {
              temperature: true,
              heartRate: true,
              respiratoryRate: true,
              bloodPressure: true,
              oxygenSaturation: true,
              weightKg: true,
            },
          })
        : prisma.encounter.findFirst({
            where: {
              patientId,
              OR: [
                { heartRate: { not: null } },
                { respiratoryRate: { not: null } },
                { temperature: { not: null } },
                { oxygenSaturation: { not: null } },
                { bloodPressure: { not: "" } },
              ],
            },
            orderBy: { visitDate: "desc" },
            select: {
              temperature: true,
              heartRate: true,
              respiratoryRate: true,
              bloodPressure: true,
              oxygenSaturation: true,
              weightKg: true,
            },
          }),
      prisma.drugInteraction.findMany(),
    ]);

  const interactions =
    storedInteractions.length > 0
      ? storedInteractions.flatMap((row) => {
          const severity: "warning" | "critical" | null =
            row.severity === "critical" ? "critical" : row.severity === "warning" ? "warning" : null;
          if (!severity) {
            return [];
          }
          return [
            {
              drugA: row.drugA,
              drugB: row.drugB,
              severity,
              effect: row.effect,
              suggestedAction: row.suggestedAction,
            },
          ];
        })
      : drugInteractions;

  return {
    now,
    patientId: patient.id,
    dateOfBirth: patient.dateOfBirth,
    allergies,
    activeDrugs: [...medications.map((item) => item.drug), ...medicationOrders.map((item) => item.medicationName)],
    medicationOrder: options?.medication,
    weightKg: vitalEncounter?.weightKg ?? weighted?.weightKg ?? null,
    vitals: vitalEncounter
      ? {
          temperature: vitalEncounter.temperature,
          heartRate: vitalEncounter.heartRate,
          respiratoryRate: vitalEncounter.respiratoryRate,
          bloodPressure: vitalEncounter.bloodPressure,
          oxygenSaturation: vitalEncounter.oxygenSaturation,
        }
      : null,
    immunizations,
    diagnoses,
    focusCodes: options?.focusCodes,
    labs: labOrders.flatMap((order) => {
      if (!order.labTest) {
        return [];
      }
      return [
        {
          code: order.labTest.code,
          name: order.labTest.name,
          status: order.status,
          orderedAt: order.orderedAt,
          releasedAt: order.labResult?.releasedAt ?? null,
          flag: order.labResult?.flag ?? null,
          value: order.labResult?.value ?? null,
          unit: order.labResult?.unit ?? "",
          resultId: order.labResult?.id ?? null,
        },
      ];
    }),
    interactions,
  };
}

export async function ruleEnabled(ruleId: string) {
  const setting = await prisma.cdssRuleSetting.findUnique({ where: { ruleId } });
  return setting ? setting.enabled : true;
}

export async function evaluatePatient(
  patientId: string,
  triggers: CdssTrigger[],
  options?: {
    vitalsEncounterId?: string;
    medication?: { name: string; dose: string };
    focusCodes?: string[];
  },
) {
  const facts = await loadCdssFacts(patientId, options);
  if (!facts) {
    return [];
  }
  const settings = await prisma.cdssRuleSetting.findMany();
  return evaluateCdss({
    triggers,
    facts,
    enabled: (ruleId) => {
      const setting = settings.find((item) => item.ruleId === ruleId);
      return setting ? setting.enabled : true;
    },
  });
}
