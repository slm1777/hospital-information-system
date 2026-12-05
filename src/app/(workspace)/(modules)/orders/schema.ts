import { z } from "zod";
import { medicationRoutes, type OrderPriorityName, type OrderTypeName } from "./labels";

export const orderTypes = ["LAB", "RADIOLOGY", "MEDICATION"] as const satisfies readonly OrderTypeName[];
export const orderPriorities = ["ROUTINE", "URGENT", "STAT"] as const satisfies readonly OrderPriorityName[];

const notes = z.string().trim().max(1000, "Keep the clinical notes under 1000 characters.");

export const medicationFields = z.object({
  medicationName: z.string().trim().min(1, "Enter the medication.").max(120, "Keep the medication name under 120 characters."),
  dose: z.string().trim().min(1, "Enter the dose.").max(80, "Keep the dose under 80 characters."),
  route: z.enum(medicationRoutes, { error: "Choose a route." }),
  frequency: z.string().trim().min(1, "Enter the frequency.").max(80, "Keep the frequency under 80 characters."),
  clinicalNotes: notes,
  priority: z.enum(orderPriorities, { error: "Choose a priority." }),
});

export const catalogOrderFields = z.object({
  clinicalNotes: notes,
  priority: z.enum(orderPriorities, { error: "Choose a priority." }),
});

export function firstIssue(error: z.ZodError) {
  return error.issues[0]?.message ?? "Check the form.";
}
