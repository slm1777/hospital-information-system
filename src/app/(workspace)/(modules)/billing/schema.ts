import { z } from "zod";

export function firstIssue(error: z.ZodError) {
  return error.issues[0]?.message ?? "Check the form.";
}

export const payerFields = z.object({
  name: z.string().trim().min(2, "Enter the payer name.").max(80, "Keep the payer name under 80 characters."),
  coveragePercent: z.coerce
    .number()
    .int("Enter a whole coverage percent.")
    .min(0, "Coverage is from 0 to 100.")
    .max(100, "Coverage is from 0 to 100."),
});

export const rejectionReason = z
  .string()
  .trim()
  .min(3, "Enter a rejection reason.")
  .max(500, "Keep the rejection reason under 500 characters.");
