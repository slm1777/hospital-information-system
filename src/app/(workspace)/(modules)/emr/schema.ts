import { z } from "zod";
import { isFutureDate, parseDateOnly } from "../patients/schema";

export const encounterTypes = ["OUTPATIENT", "INPATIENT", "EMERGENCY"] as const;
export const allergyTypes = ["DRUG", "FOOD", "ENVIRONMENTAL"] as const;
export const allergySeverities = ["MILD", "MODERATE", "SEVERE"] as const;
export const medicationStatuses = ["ACTIVE", "STOPPED"] as const;
export const problemStatuses = ["ACTIVE", "RESOLVED"] as const;
export const medicationRoutes = [
  "Oral",
  "Intravenous",
  "Intramuscular",
  "Subcutaneous",
  "Topical",
  "Inhalation",
  "Rectal",
  "Other",
] as const;

export const encounterTypeLabels: Record<(typeof encounterTypes)[number], string> = {
  OUTPATIENT: "Outpatient",
  INPATIENT: "Inpatient",
  EMERGENCY: "Emergency",
};

export const allergyTypeLabels: Record<(typeof allergyTypes)[number], string> = {
  DRUG: "Drug",
  FOOD: "Food",
  ENVIRONMENTAL: "Environmental",
};

export const allergySeverityLabels: Record<(typeof allergySeverities)[number], string> = {
  MILD: "Mild",
  MODERATE: "Moderate",
  SEVERE: "Severe",
};

export const medicationStatusLabels: Record<(typeof medicationStatuses)[number], string> = {
  ACTIVE: "Active",
  STOPPED: "Stopped",
};

export const problemStatusLabels: Record<(typeof problemStatuses)[number], string> = {
  ACTIVE: "Active",
  RESOLVED: "Resolved",
};

const requiredText = (label: string, max: number) =>
  z.string().trim().min(1, `${label} is required`).max(max);

const optionalText = (max: number) => z.string().trim().max(max);

const dateField = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a date");

export const visitFields = z.object({
  visitDate: dateField,
  type: z.enum(encounterTypes),
  doctorId: z.string().trim().min(1, "Choose the attending doctor"),
});

export const noteFields = z.object({
  chiefComplaint: optionalText(500),
  historyOfPresentIllness: optionalText(4000),
  examination: optionalText(4000),
  assessment: optionalText(4000),
  plan: optionalText(4000),
});

export const vitalFields = z.object({
  temperature: optionalText(10),
  heartRate: optionalText(10),
  respiratoryRate: optionalText(10),
  bloodPressure: optionalText(20),
  oxygenSaturation: optionalText(10),
  weightKg: optionalText(10),
  heightCm: optionalText(10),
});

export const medicationFields = z.object({
  drug: requiredText("Drug", 160),
  dose: requiredText("Dose", 80),
  route: z.enum(medicationRoutes),
  frequency: requiredText("Frequency", 80),
  startDate: dateField,
  stopDate: z.union([dateField, z.literal("")]),
  status: z.enum(medicationStatuses),
});

export const allergyFields = z.object({
  allergen: requiredText("Allergen", 120),
  type: z.enum(allergyTypes),
  reaction: requiredText("Reaction", 300),
  severity: z.enum(allergySeverities),
});

export const immunizationFields = z.object({
  vaccine: requiredText("Vaccine", 160),
  date: dateField,
  doseNumber: z.string().trim().regex(/^\d+$/, "Dose number is required"),
  lot: optionalText(60),
});

export const historyFields = z.object({
  medical: optionalText(4000),
  surgical: optionalText(4000),
  family: optionalText(4000),
  social: optionalText(4000),
});

export const problemFields = z.object({
  name: requiredText("Problem", 200),
  status: z.enum(problemStatuses),
});

export type FormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
};

export function fieldErrorsOf(error: z.ZodError) {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    fieldErrors[key] ??= issue.message;
  }
  return fieldErrors;
}

export function readText(formData: FormData, name: string) {
  return String(formData.get(name) ?? "");
}

export function pastOrToday(value: string) {
  return !isFutureDate(parseDateOnly(value));
}

export { parseDateOnly };
