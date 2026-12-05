import { z } from "zod";

export const diagnosisField = z
  .string()
  .trim()
  .min(1, "Enter the admission diagnosis.")
  .max(400, "Keep the diagnosis under 400 characters.");

const summaryText = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `Enter the ${label}.`)
    .max(1000, `Keep the ${label} under 1000 characters.`);

export const dischargeSummary = z.object({
  dischargeDiagnosis: summaryText("discharge diagnosis"),
  treatmentGiven: summaryText("treatment given"),
  dischargeMedications: summaryText("discharge medications"),
  followUp: summaryText("follow-up plan"),
});

export function firstIssue(error: z.ZodError) {
  return error.issues[0]?.message ?? "Check the form.";
}
