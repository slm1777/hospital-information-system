import type { Prisma } from "@prisma/client";
import { hospitalName } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { isFhirType, mrnSystem, type FhirType } from "./resources";

const importedTypes = new Set<FhirType>([
  "Encounter",
  "Condition",
  "Observation",
  "MedicationRequest",
  "AllergyIntolerance",
  "Immunization",
  "DiagnosticReport",
  "ImagingStudy",
]);

const idPattern = /^[A-Za-z0-9._:-]{1,80}$/;

export type ImportRow = {
  resourceType: FhirType;
  externalId: string;
  occurredAt: Date | null;
  summary: string;
  payload: Prisma.InputJsonValue;
  stored: boolean;
};

type PatientMatch = { id: string; mrn: string; nationalId: string };

function asRecord(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function textValue(value: unknown) {
  const record = asRecord(value);
  if (!record) {
    return "";
  }
  if (typeof record.text === "string") {
    return record.text;
  }
  const coding = Array.isArray(record.coding) ? asRecord(record.coding[0]) : null;
  if (coding && typeof coding.display === "string") {
    return coding.display;
  }
  if (coding && typeof coding.code === "string") {
    return coding.code;
  }
  return "";
}

function firstText(resource: Record<string, unknown>, key: string) {
  const value = resource[key];
  if (typeof value === "string") {
    return value;
  }
  if (Array.isArray(value)) {
    return textValue(value[0]);
  }
  return textValue(value);
}

function clip(value: string) {
  const trimmed = value.replace(/\s+/g, " ").trim();
  return trimmed.length > 160 ? `${trimmed.slice(0, 157)}...` : trimmed;
}

function summaryFor(resource: Record<string, unknown>) {
  const type = String(resource.resourceType);
  if (type === "Encounter") {
    return clip(firstText(resource, "reasonCode") || "Encounter");
  }
  if (type === "Condition" || type === "AllergyIntolerance") {
    return clip(textValue(resource.code) || type);
  }
  if (type === "Observation") {
    const name = textValue(resource.code) || "Observation";
    const quantity = asRecord(resource.valueQuantity);
    const amount = quantity && typeof quantity.value === "number" ? ` ${quantity.value}${typeof quantity.unit === "string" ? ` ${quantity.unit}` : ""}` : "";
    const reading = typeof resource.valueString === "string" ? ` ${resource.valueString}` : amount;
    return clip(`${name}${reading}`);
  }
  if (type === "MedicationRequest") {
    return clip(textValue(resource.medicationCodeableConcept) || "Medication");
  }
  if (type === "Immunization") {
    return clip(textValue(resource.vaccineCode) || "Immunization");
  }
  if (type === "DiagnosticReport") {
    const conclusion = typeof resource.conclusion === "string" ? resource.conclusion : "";
    return clip([textValue(resource.code) || "Report", conclusion].filter(Boolean).join(" · "));
  }
  if (type === "ImagingStudy") {
    const modality = Array.isArray(resource.modality) ? asRecord(resource.modality[0]) : null;
    const code = modality && typeof modality.code === "string" ? modality.code : "";
    return clip([code, typeof resource.description === "string" ? resource.description : ""].filter(Boolean).join(" ") || "Imaging study");
  }
  return type;
}

function occurredAt(resource: Record<string, unknown>) {
  const period = asRecord(resource.period);
  const candidates = [
    period?.start,
    resource.effectiveDateTime,
    resource.authoredOn,
    resource.recordedDate,
    resource.occurrenceDateTime,
    resource.issued,
    resource.started,
  ];
  for (const candidate of candidates) {
    if (typeof candidate !== "string") {
      continue;
    }
    const date = new Date(candidate);
    if (!Number.isNaN(date.getTime())) {
      return date;
    }
  }
  return null;
}

function matchesPatient(resource: Record<string, unknown>, patient: PatientMatch) {
  if (resource.id === patient.id) {
    return true;
  }
  const identifiers = Array.isArray(resource.identifier) ? resource.identifier : [];
  for (const item of identifiers) {
    const row = asRecord(item);
    const value = row && typeof row.value === "string" ? row.value : "";
    const system = row && typeof row.system === "string" ? row.system : "";
    if (!value) {
      continue;
    }
    if ((system === mrnSystem || value === patient.mrn) && value === patient.mrn) {
      return true;
    }
    if (value === patient.nationalId) {
      return true;
    }
  }
  return false;
}

export function facilityNameError(value: string) {
  const name = value.trim();
  if (name.length < 2 || name.length > 80) {
    return "Enter the source facility name.";
  }
  if (name.toLocaleLowerCase() === hospitalName.toLocaleLowerCase()) {
    return "Name the other facility. This hospital's chart stays in the local record.";
  }
  return null;
}

export async function readImport(text: string, patient: PatientMatch, facilityName: string) {
  const nameError = facilityNameError(facilityName);
  if (nameError) {
    return { error: nameError };
  }
  if (text.length > 500_000) {
    return { error: "That bundle is too large." };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { error: "The file is not JSON." };
  }
  const bundle = asRecord(parsed);
  if (!bundle || bundle.resourceType !== "Bundle" || !Array.isArray(bundle.entry)) {
    return { error: "The file needs a FHIR Bundle." };
  }
  if (bundle.entry.length > 200) {
    return { error: "A bundle can hold up to 200 entries." };
  }

  const patients = bundle.entry
    .map((entry) => asRecord(asRecord(entry)?.resource))
    .filter((resource): resource is Record<string, unknown> => resource?.resourceType === "Patient");
  if (patients.length === 0) {
    return { error: "The bundle needs a Patient resource for this chart." };
  }
  if (patients.some((resource) => !matchesPatient(resource, patient))) {
    return { error: "This bundle belongs to a different patient." };
  }

  const rows: Omit<ImportRow, "stored">[] = [];
  const seen = new Set<string>();
  for (const entry of bundle.entry) {
    const resource = asRecord(asRecord(entry)?.resource);
    if (!resource) {
      return { error: "Each bundle entry needs a resource." };
    }
    const type = typeof resource.resourceType === "string" ? resource.resourceType : "";
    if (type === "Patient") {
      continue;
    }
    if (!isFhirType(type) || !importedTypes.has(type)) {
      return { error: "The bundle contains a resource this hospital does not import." };
    }
    const externalId = typeof resource.id === "string" ? resource.id : "";
    if (!idPattern.test(externalId)) {
      return { error: "Each imported resource needs an id." };
    }
    const key = `${type}|${externalId}`;
    if (seen.has(key)) {
      return { error: "The bundle repeats a resource id." };
    }
    seen.add(key);
    const payload = JSON.stringify(resource);
    if (payload.length > 100_000) {
      return { error: "A resource in the bundle is too large." };
    }
    rows.push({
      resourceType: type,
      externalId,
      occurredAt: occurredAt(resource),
      summary: summaryFor(resource) || type,
      payload: JSON.parse(payload) as Prisma.InputJsonValue,
    });
  }

  const existing = await prisma.externalRecord.findMany({
    where: { patientId: patient.id, facilityName: facilityName.trim() },
    select: { resourceType: true, externalId: true },
  });
  const stored = new Set(existing.map((row) => `${row.resourceType}|${row.externalId}`));
  const preview = rows.map((row) => ({ ...row, stored: stored.has(`${row.resourceType}|${row.externalId}`) }));
  return { rows: preview, facilityName: facilityName.trim() };
}

export async function storeImport(patientId: string, facilityName: string, rows: ImportRow[]) {
  const fresh = rows.filter((row) => !row.stored);
  if (fresh.length === 0) {
    return { saved: 0, skipped: rows.length };
  }
  await prisma.externalRecord.createMany({
    data: fresh.map((row) => ({
      patientId,
      facilityName,
      resourceType: row.resourceType,
      externalId: row.externalId,
      occurredAt: row.occurredAt,
      summary: row.summary,
      payload: row.payload,
    })),
  });
  return { saved: fresh.length, skipped: rows.length - fresh.length };
}
