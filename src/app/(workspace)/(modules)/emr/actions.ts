"use server";

import { Prisma } from "@prisma/client";
import { redirect } from "next/navigation";
import { logAction } from "@/lib/audit";
import { recordCaseFromDiagnosis } from "../public-health/surveillance";
import { evaluatePatient } from "@/lib/cdss/facts";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { canMaintainChart, canWriteClinicalNote, canWriteVitals } from "./access";
import { recordRevision, restoreDiagnosis, withdrawDiagnosis } from "./history";
import { calculateBodyMassIndex, todayUtcDate } from "./format";
import type { ZodError } from "zod";
import {
  allergyFields,
  fieldErrorsOf,
  historyFields,
  immunizationFields,
  medicationFields,
  noteFields,
  pastOrToday,
  parseDateOnly,
  problemFields,
  readText,
  visitFields,
  vitalFields,
  type FormState,
} from "./schema";

const chartPath = (patientId: string) => `/patients/${patientId}?tab=emr`;
const encounterPath = (patientId: string, encounterId: string) =>
  `/patients/${patientId}/emr/encounters/${encounterId}`;

async function requireChartWriter() {
  const user = await requireModule("emr");
  if (!canMaintainChart(user.role)) {
    redirect("/access-denied");
  }
  return user;
}

function invalid(error: ZodError): FormState {
  return {
    error: "Check the highlighted fields.",
    fieldErrors: fieldErrorsOf(error),
  };
}

function optionalNumber(value: string) {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

function inRange(value: number | null, min: number, max: number) {
  return value === null || (value >= min && value <= max);
}

async function ownedEncounter(patientId: string, encounterId: string) {
  return prisma.encounter.findFirst({
    where: { id: encounterId, patientId },
  });
}

export async function createEncounter(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await requireChartWriter();
  const patientId = readText(formData, "patientId");
  const values = {
    visitDate: readText(formData, "visitDate"),
    type: readText(formData, "type"),
    doctorId: readText(formData, "doctorId"),
  };
  const parsed = visitFields.safeParse(values);
  if (!parsed.success) {
    return { error: "Check the highlighted fields.", fieldErrors: fieldErrorsOf(parsed.error) };
  }
  if (!pastOrToday(parsed.data.visitDate)) {
    return { error: "The visit date has to be today or earlier.", fieldErrors: { visitDate: "The visit date has to be today or earlier." } };
  }

  const [patient, doctor] = await Promise.all([
    prisma.patient.findUnique({ where: { id: patientId }, select: { id: true } }),
    prisma.user.findFirst({
      where: { id: parsed.data.doctorId, role: "DOCTOR", active: true },
      select: { id: true },
    }),
  ]);
  if (!patient) {
    return { error: "This patient chart is no longer available." };
  }
  if (!doctor) {
    return { error: "Choose an active doctor.", fieldErrors: { doctorId: "Choose an active doctor." } };
  }

  const encounter = await prisma.encounter.create({
    data: {
      patientId,
      visitDate: parseDateOnly(parsed.data.visitDate),
      type: parsed.data.type,
      doctorId: doctor.id,
    },
  });
  await logAction({
    userId: actor.id,
    patientId,
    action: "CREATE",
    entity: "Encounter",
    entityId: encounter.id,
    details: { patientId },
  });
  redirect(encounterPath(patientId, encounter.id));
}

export async function updateEncounterVisit(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await requireChartWriter();
  const patientId = readText(formData, "patientId");
  const encounterId = readText(formData, "encounterId");
  const values = {
    visitDate: readText(formData, "visitDate"),
    type: readText(formData, "type"),
    doctorId: readText(formData, "doctorId"),
  };
  const parsed = visitFields.safeParse(values);
  if (!parsed.success) {
    return { error: "Check the highlighted fields.", fieldErrors: fieldErrorsOf(parsed.error) };
  }
  if (!pastOrToday(parsed.data.visitDate)) {
    return { error: "The visit date has to be today or earlier.", fieldErrors: { visitDate: "The visit date has to be today or earlier." } };
  }

  const encounter = await ownedEncounter(patientId, encounterId);
  if (!encounter) {
    return { error: "This encounter is no longer available." };
  }
  const doctor = await prisma.user.findFirst({
    where: {
      id: parsed.data.doctorId,
      role: "DOCTOR",
      OR: [{ active: true }, { id: encounter.doctorId }],
    },
    select: { id: true },
  });
  if (!doctor) {
    return { error: "Choose an active doctor.", fieldErrors: { doctorId: "Choose an active doctor." } };
  }

  await recordRevision({
    patientId,
    encounterId: encounter.id,
    entity: "Encounter",
    entityId: encounter.id,
    editorId: actor.id,
    change: "update",
    before: {
      visitDate: encounter.visitDate.toISOString().slice(0, 10),
      type: encounter.type,
      doctorId: encounter.doctorId,
    },
  });
  await prisma.encounter.update({
    where: { id: encounter.id },
    data: {
      visitDate: parseDateOnly(parsed.data.visitDate),
      type: parsed.data.type,
      doctorId: doctor.id,
    },
  });
  await logAction({
    userId: actor.id,
    patientId,
    action: "UPDATE",
    entity: "Encounter",
    entityId: encounter.id,
    details: { fields: ["visitDate", "type", "doctorId"] },
  });
  redirect(encounterPath(patientId, encounter.id));
}

export async function updateEncounterNote(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await requireModule("emr");
  if (!canWriteClinicalNote(actor.role)) {
    redirect("/access-denied");
  }
  const patientId = readText(formData, "patientId");
  const encounterId = readText(formData, "encounterId");
  const values = {
    chiefComplaint: readText(formData, "chiefComplaint"),
    historyOfPresentIllness: readText(formData, "historyOfPresentIllness"),
    examination: readText(formData, "examination"),
    assessment: readText(formData, "assessment"),
    plan: readText(formData, "plan"),
  };
  const parsed = noteFields.safeParse(values);
  if (!parsed.success) {
    return { error: "Check the highlighted fields.", fieldErrors: fieldErrorsOf(parsed.error) };
  }
  const encounter = await ownedEncounter(patientId, encounterId);
  if (!encounter) {
    return { error: "This encounter is no longer available." };
  }

  await recordRevision({
    patientId,
    encounterId: encounter.id,
    entity: "Encounter",
    entityId: encounter.id,
    editorId: actor.id,
    change: "update",
    before: {
      chiefComplaint: encounter.chiefComplaint,
      historyOfPresentIllness: encounter.historyOfPresentIllness,
      examination: encounter.examination,
      assessment: encounter.assessment,
      plan: encounter.plan,
    },
  });
  await prisma.encounter.update({
    where: { id: encounter.id },
    data: parsed.data,
  });
  await logAction({
    userId: actor.id,
    patientId,
    action: "UPDATE",
    entity: "Encounter",
    entityId: encounter.id,
    details: { fields: ["chiefComplaint", "historyOfPresentIllness", "examination", "assessment", "plan"] },
  });
  redirect(encounterPath(patientId, encounter.id));
}

export async function updateVitals(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await requireModule("emr");
  if (!canWriteVitals(actor.role)) {
    redirect("/access-denied");
  }
  const patientId = readText(formData, "patientId");
  const encounterId = readText(formData, "encounterId");
  const values = {
    temperature: readText(formData, "temperature"),
    heartRate: readText(formData, "heartRate"),
    respiratoryRate: readText(formData, "respiratoryRate"),
    bloodPressure: readText(formData, "bloodPressure"),
    oxygenSaturation: readText(formData, "oxygenSaturation"),
    weightKg: readText(formData, "weightKg"),
    heightCm: readText(formData, "heightCm"),
  };
  const parsed = vitalFields.safeParse(values);
  if (!parsed.success) {
    return { error: "Check the highlighted fields.", fieldErrors: fieldErrorsOf(parsed.error) };
  }

  const temperature = optionalNumber(parsed.data.temperature);
  const heartRate = optionalNumber(parsed.data.heartRate);
  const respiratoryRate = optionalNumber(parsed.data.respiratoryRate);
  const oxygenSaturation = optionalNumber(parsed.data.oxygenSaturation);
  const weightKg = optionalNumber(parsed.data.weightKg);
  const heightCm = optionalNumber(parsed.data.heightCm);
  const fieldErrors: Record<string, string> = {};
  if (Number.isNaN(temperature) || !inRange(temperature, 30, 45)) fieldErrors.temperature = "Enter a temperature from 30 to 45 °C.";
  if (Number.isNaN(heartRate) || !inRange(heartRate, 20, 250) || (heartRate !== null && !Number.isInteger(heartRate))) {
    fieldErrors.heartRate = "Enter a whole-number heart rate from 20 to 250.";
  }
  if (
    Number.isNaN(respiratoryRate) ||
    !inRange(respiratoryRate, 4, 80) ||
    (respiratoryRate !== null && !Number.isInteger(respiratoryRate))
  ) {
    fieldErrors.respiratoryRate = "Enter a whole-number respiratory rate from 4 to 80.";
  }
  if (parsed.data.bloodPressure && !/^\d{2,3}\/\d{2,3}$/.test(parsed.data.bloodPressure)) {
    fieldErrors.bloodPressure = "Enter blood pressure as systolic/diastolic, for example 120/80.";
  }
  if (
    Number.isNaN(oxygenSaturation) ||
    !inRange(oxygenSaturation, 50, 100) ||
    (oxygenSaturation !== null && !Number.isInteger(oxygenSaturation))
  ) {
    fieldErrors.oxygenSaturation = "Enter oxygen saturation from 50 to 100.";
  }
  if (Number.isNaN(weightKg) || !inRange(weightKg, 0.2, 400)) fieldErrors.weightKg = "Enter weight in kilograms.";
  if (Number.isNaN(heightCm) || !inRange(heightCm, 20, 250)) fieldErrors.heightCm = "Enter height in centimeters.";
  if (Object.keys(fieldErrors).length > 0) {
    return { error: "Check the highlighted fields.", fieldErrors };
  }

  const encounter = await ownedEncounter(patientId, encounterId);
  if (!encounter) {
    return { error: "This encounter is no longer available." };
  }

  const bodyMassIndex =
    weightKg !== null && heightCm !== null ? calculateBodyMassIndex(weightKg, heightCm) : null;
  await recordRevision({
    patientId,
    encounterId: encounter.id,
    entity: "Encounter",
    entityId: encounter.id,
    editorId: actor.id,
    change: "update",
    before: {
      temperature: encounter.temperature,
      heartRate: encounter.heartRate,
      respiratoryRate: encounter.respiratoryRate,
      bloodPressure: encounter.bloodPressure,
      oxygenSaturation: encounter.oxygenSaturation,
      weightKg: encounter.weightKg,
      heightCm: encounter.heightCm,
      bodyMassIndex: encounter.bodyMassIndex,
    },
  });
  await prisma.encounter.update({
    where: { id: encounter.id },
    data: {
      temperature,
      heartRate,
      respiratoryRate,
      bloodPressure: parsed.data.bloodPressure,
      oxygenSaturation,
      weightKg,
      heightCm,
      bodyMassIndex,
    },
  });
  await logAction({
    userId: actor.id,
    patientId,
    action: "UPDATE",
    entity: "Encounter",
    entityId: encounter.id,
    details: {
      fields: [
        "temperature",
        "heartRate",
        "respiratoryRate",
        "bloodPressure",
        "oxygenSaturation",
        "weightKg",
        "heightCm",
        "bodyMassIndex",
      ],
    },
  });
  const support = await evaluatePatient(patientId, ["vitals"], { vitalsEncounterId: encounter.id });
  const ews = support.find((alert) => alert.ruleId === "early-warning");
  if (ews) {
    await logAction({
      userId: actor.id,
      patientId,
      action: "CREATE",
      entity: "CdssAlert",
      entityId: encounter.id,
      details: { ruleId: "early-warning", patientId, severity: ews.severity },
    });
    redirect(`${encounterPath(patientId, encounter.id)}?cdss=ews`);
  }
  redirect(encounterPath(patientId, encounter.id));
}

export async function addDiagnosis(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await requireModule("emr");
  if (!canWriteClinicalNote(actor.role)) {
    redirect("/access-denied");
  }
  const patientId = readText(formData, "patientId");
  const encounterId = readText(formData, "encounterId");
  const code = readText(formData, "code").trim();
  const encounter = await ownedEncounter(patientId, encounterId);
  const icd = await prisma.icd10Code.findUnique({ where: { code } });
  if (!encounter || !icd) {
    return { error: "Choose a code from the list." };
  }

  const removed = await prisma.diagnosis.findFirst({
    where: { encounterId: encounter.id, code: icd.code, deletedAt: { not: null } },
  });
  if (removed) {
    await restoreDiagnosis({
      diagnosis: removed,
      patientId,
      editorId: actor.id,
    });
    await logAction({
      userId: actor.id,
      patientId,
      action: "UPDATE",
      entity: "Diagnosis",
      entityId: removed.id,
      details: { encounterId: encounter.id, code: icd.code, change: "restored" },
    });
    await recordCaseFromDiagnosis(removed.id, actor.id);
    redirect(encounterPath(patientId, encounter.id));
  }

  try {
    const diagnosis = await prisma.diagnosis.create({
      data: { encounterId: encounter.id, code: icd.code },
    });
    await logAction({
      userId: actor.id,
      patientId,
      action: "CREATE",
      entity: "Diagnosis",
      entityId: diagnosis.id,
      details: { encounterId: encounter.id, code: icd.code },
    });
    await recordCaseFromDiagnosis(diagnosis.id, actor.id);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "This code is already on the encounter." };
    }
    throw error;
  }
  redirect(encounterPath(patientId, encounter.id));
}

export async function removeDiagnosis(formData: FormData) {
  const actor = await requireModule("emr");
  if (!canWriteClinicalNote(actor.role)) {
    redirect("/access-denied");
  }
  const patientId = readText(formData, "patientId");
  const encounterId = readText(formData, "encounterId");
  const diagnosisId = readText(formData, "diagnosisId");
  const diagnosis = await prisma.diagnosis.findFirst({
    where: { id: diagnosisId, encounterId, deletedAt: null, encounter: { patientId } },
  });
  if (!diagnosis) {
    redirect(encounterPath(patientId, encounterId));
  }
  await withdrawDiagnosis({ diagnosis, patientId, editorId: actor.id });
  await logAction({
    userId: actor.id,
    patientId,
    action: "UPDATE",
    entity: "Diagnosis",
    entityId: diagnosis.id,
    details: { change: "removed", encounterId, code: diagnosis.code },
  });
  redirect(encounterPath(patientId, encounterId));
}

export async function saveMedication(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await requireChartWriter();
  const patientId = readText(formData, "patientId");
  const parsed = medicationFields.safeParse({
    drug: readText(formData, "drug"),
    dose: readText(formData, "dose"),
    route: readText(formData, "route"),
    frequency: readText(formData, "frequency"),
    startDate: readText(formData, "startDate"),
    stopDate: readText(formData, "stopDate"),
    status: readText(formData, "status"),
  });
  if (!parsed.success) {
    return invalid(parsed.error);
  }
  if (!pastOrToday(parsed.data.startDate)) {
    return { error: "The start date has to be today or earlier.", fieldErrors: { startDate: "The start date has to be today or earlier." } };
  }
  if (parsed.data.status === "STOPPED" && !parsed.data.stopDate) {
    return { error: "Enter the stop date.", fieldErrors: { stopDate: "Enter the stop date." } };
  }
  if (parsed.data.stopDate && parsed.data.stopDate < parsed.data.startDate) {
    return { error: "The stop date is on or after the start date.", fieldErrors: { stopDate: "The stop date is on or after the start date." } };
  }
  const patient = await prisma.patient.findUnique({ where: { id: patientId }, select: { id: true } });
  if (!patient) {
    return { error: "This patient chart is no longer available." };
  }

  const medication = await prisma.medication.create({
    data: {
      patientId,
      drug: parsed.data.drug,
      dose: parsed.data.dose,
      route: parsed.data.route,
      frequency: parsed.data.frequency,
      startDate: parseDateOnly(parsed.data.startDate),
      stopDate: parsed.data.stopDate ? parseDateOnly(parsed.data.stopDate) : null,
      status: parsed.data.status,
    },
  });
  await logAction({
    userId: actor.id,
    patientId,
    action: "CREATE",
    entity: "Medication",
    entityId: medication.id,
    details: { patientId, status: medication.status },
  });
  redirect(chartPath(patientId));
}

export async function setMedicationStatus(formData: FormData) {
  const actor = await requireChartWriter();
  const patientId = readText(formData, "patientId");
  const medicationId = readText(formData, "medicationId");
  const status = readText(formData, "status") === "STOPPED" ? "STOPPED" : "ACTIVE";
  const medication = await prisma.medication.findFirst({ where: { id: medicationId, patientId, deletedAt: null } });
  if (!medication) {
    redirect(chartPath(patientId));
  }
  await recordRevision({
    patientId,
    entity: "Medication",
    entityId: medication.id,
    editorId: actor.id,
    change: "update",
    before: {
      status: medication.status,
      stopDate: medication.stopDate ? medication.stopDate.toISOString().slice(0, 10) : null,
    },
  });
  await prisma.medication.update({
    where: { id: medication.id },
    data: {
      status,
      stopDate: status === "STOPPED" ? (medication.stopDate ?? todayUtcDate()) : null,
    },
  });
  await logAction({
    userId: actor.id,
    patientId,
    action: "UPDATE",
    entity: "Medication",
    entityId: medication.id,
    details: { fields: ["status", "stopDate"] },
  });
  redirect(chartPath(patientId));
}

export async function removeMedication(formData: FormData) {
  const actor = await requireChartWriter();
  const patientId = readText(formData, "patientId");
  const medicationId = readText(formData, "medicationId");
  const medication = await prisma.medication.findFirst({ where: { id: medicationId, patientId, deletedAt: null } });
  if (!medication) {
    redirect(chartPath(patientId));
  }
  await recordRevision({
    patientId,
    entity: "Medication",
    entityId: medication.id,
    editorId: actor.id,
    change: "removed",
    before: { drug: medication.drug, dose: medication.dose, status: medication.status },
  });
  await prisma.medication.update({ where: { id: medication.id }, data: { deletedAt: new Date() } });
  await logAction({
    userId: actor.id,
    patientId,
    action: "UPDATE",
    entity: "Medication",
    entityId: medication.id,
    details: { change: "removed", patientId },
  });
  redirect(chartPath(patientId));
}

export async function saveAllergy(_previous: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireChartWriter();
  const patientId = readText(formData, "patientId");
  const parsed = allergyFields.safeParse({
    allergen: readText(formData, "allergen"),
    type: readText(formData, "type"),
    reaction: readText(formData, "reaction"),
    severity: readText(formData, "severity"),
  });
  if (!parsed.success) {
    return invalid(parsed.error);
  }
  const patient = await prisma.patient.findUnique({ where: { id: patientId }, select: { id: true } });
  if (!patient) {
    return { error: "This patient chart is no longer available." };
  }
  const allergy = await prisma.allergy.create({ data: { patientId, ...parsed.data } });
  await logAction({
    userId: actor.id,
    patientId,
    action: "CREATE",
    entity: "Allergy",
    entityId: allergy.id,
    details: { patientId, type: allergy.type, severity: allergy.severity },
  });
  redirect(chartPath(patientId));
}

export async function removeAllergy(formData: FormData) {
  const actor = await requireChartWriter();
  const patientId = readText(formData, "patientId");
  const allergyId = readText(formData, "allergyId");
  const allergy = await prisma.allergy.findFirst({ where: { id: allergyId, patientId, deletedAt: null } });
  if (!allergy) {
    redirect(chartPath(patientId));
  }
  await recordRevision({
    patientId,
    entity: "Allergy",
    entityId: allergy.id,
    editorId: actor.id,
    change: "removed",
    before: { allergen: allergy.allergen, type: allergy.type, severity: allergy.severity },
  });
  await prisma.allergy.update({ where: { id: allergy.id }, data: { deletedAt: new Date() } });
  await logAction({
    userId: actor.id,
    patientId,
    action: "UPDATE",
    entity: "Allergy",
    entityId: allergy.id,
    details: { change: "removed", patientId },
  });
  redirect(chartPath(patientId));
}

export async function saveImmunization(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await requireChartWriter();
  const patientId = readText(formData, "patientId");
  const parsed = immunizationFields.safeParse({
    vaccine: readText(formData, "vaccine"),
    date: readText(formData, "date"),
    doseNumber: readText(formData, "doseNumber"),
    lot: readText(formData, "lot"),
  });
  if (!parsed.success) {
    return invalid(parsed.error);
  }
  const doseNumber = Number(parsed.data.doseNumber);
  if (doseNumber < 1 || doseNumber > 20) {
    return { error: "Dose number is from 1 to 20.", fieldErrors: { doseNumber: "Dose number is from 1 to 20." } };
  }
  if (!pastOrToday(parsed.data.date)) {
    return { error: "The immunization date has to be today or earlier.", fieldErrors: { date: "The immunization date has to be today or earlier." } };
  }
  const patient = await prisma.patient.findUnique({ where: { id: patientId }, select: { id: true } });
  if (!patient) {
    return { error: "This patient chart is no longer available." };
  }
  const immunization = await prisma.immunization.create({
    data: {
      patientId,
      vaccine: parsed.data.vaccine,
      date: parseDateOnly(parsed.data.date),
      doseNumber,
      lot: parsed.data.lot,
    },
  });
  await logAction({
    userId: actor.id,
    patientId,
    action: "CREATE",
    entity: "Immunization",
    entityId: immunization.id,
    details: { patientId, doseNumber },
  });
  redirect(chartPath(patientId));
}

export async function removeImmunization(formData: FormData) {
  const actor = await requireChartWriter();
  const patientId = readText(formData, "patientId");
  const immunizationId = readText(formData, "immunizationId");
  const immunization = await prisma.immunization.findFirst({
    where: { id: immunizationId, patientId, deletedAt: null },
  });
  if (!immunization) {
    redirect(chartPath(patientId));
  }
  await recordRevision({
    patientId,
    entity: "Immunization",
    entityId: immunization.id,
    editorId: actor.id,
    change: "removed",
    before: { vaccine: immunization.vaccine, doseNumber: immunization.doseNumber },
  });
  await prisma.immunization.update({ where: { id: immunization.id }, data: { deletedAt: new Date() } });
  await logAction({
    userId: actor.id,
    patientId,
    action: "UPDATE",
    entity: "Immunization",
    entityId: immunization.id,
    details: { change: "removed", patientId },
  });
  redirect(chartPath(patientId));
}

export async function saveHistory(_previous: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireChartWriter();
  const patientId = readText(formData, "patientId");
  const parsed = historyFields.safeParse({
    medical: readText(formData, "medical"),
    surgical: readText(formData, "surgical"),
    family: readText(formData, "family"),
    social: readText(formData, "social"),
  });
  if (!parsed.success) {
    return invalid(parsed.error);
  }
  const patient = await prisma.patient.findUnique({ where: { id: patientId }, select: { id: true } });
  if (!patient) {
    return { error: "This patient chart is no longer available." };
  }
  const existing = await prisma.clinicalHistory.findUnique({ where: { patientId } });
  if (existing) {
    await recordRevision({
      patientId,
      entity: "ClinicalHistory",
      entityId: patientId,
      editorId: actor.id,
      change: "update",
      before: {
        medical: existing.medical,
        surgical: existing.surgical,
        family: existing.family,
        social: existing.social,
      },
    });
  }
  await prisma.clinicalHistory.upsert({
    where: { patientId },
    create: { patientId, ...parsed.data },
    update: parsed.data,
  });
  const changed = (["medical", "surgical", "family", "social"] as const).filter(
    (field) => (existing?.[field] ?? "") !== parsed.data[field],
  );
  await logAction({
    userId: actor.id,
    patientId,
    action: existing ? "UPDATE" : "CREATE",
    entity: "ClinicalHistory",
    entityId: patientId,
    details: { fields: changed },
  });
  redirect(`${chartPath(patientId)}#history`);
}

export async function saveProblem(_previous: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireChartWriter();
  const patientId = readText(formData, "patientId");
  const parsed = problemFields.safeParse({
    name: readText(formData, "name"),
    status: readText(formData, "status"),
  });
  if (!parsed.success) {
    return invalid(parsed.error);
  }
  const patient = await prisma.patient.findUnique({ where: { id: patientId }, select: { id: true } });
  if (!patient) {
    return { error: "This patient chart is no longer available." };
  }
  const problem = await prisma.problem.create({ data: { patientId, ...parsed.data } });
  await logAction({
    userId: actor.id,
    patientId,
    action: "CREATE",
    entity: "Problem",
    entityId: problem.id,
    details: { patientId, status: problem.status },
  });
  redirect(chartPath(patientId));
}

export async function setProblemStatus(formData: FormData) {
  const actor = await requireChartWriter();
  const patientId = readText(formData, "patientId");
  const problemId = readText(formData, "problemId");
  const status = readText(formData, "status") === "RESOLVED" ? "RESOLVED" : "ACTIVE";
  const problem = await prisma.problem.findFirst({ where: { id: problemId, patientId, deletedAt: null } });
  if (!problem) {
    redirect(chartPath(patientId));
  }
  await recordRevision({
    patientId,
    entity: "Problem",
    entityId: problem.id,
    editorId: actor.id,
    change: "update",
    before: { status: problem.status },
  });
  await prisma.problem.update({ where: { id: problem.id }, data: { status } });
  await logAction({
    userId: actor.id,
    patientId,
    action: "UPDATE",
    entity: "Problem",
    entityId: problem.id,
    details: { fields: ["status"] },
  });
  redirect(chartPath(patientId));
}

export async function removeProblem(formData: FormData) {
  const actor = await requireChartWriter();
  const patientId = readText(formData, "patientId");
  const problemId = readText(formData, "problemId");
  const problem = await prisma.problem.findFirst({ where: { id: problemId, patientId, deletedAt: null } });
  if (!problem) {
    redirect(chartPath(patientId));
  }
  await recordRevision({
    patientId,
    entity: "Problem",
    entityId: problem.id,
    editorId: actor.id,
    change: "removed",
    before: { name: problem.name, status: problem.status },
  });
  await prisma.problem.update({ where: { id: problem.id }, data: { deletedAt: new Date() } });
  await logAction({
    userId: actor.id,
    patientId,
    action: "UPDATE",
    entity: "Problem",
    entityId: problem.id,
    details: { change: "removed", patientId },
  });
  redirect(chartPath(patientId));
}
