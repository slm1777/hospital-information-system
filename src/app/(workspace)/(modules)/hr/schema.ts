import { z } from "zod";

export function firstIssue(error: z.ZodError) {
  return error.issues[0]?.message ?? "Check the form.";
}

const name = z.string().trim().min(2, "Enter a name.").max(80, "Keep the name under 80 characters.");
const title = z.string().trim().min(2, "Enter a job title.").max(80, "Keep the job title under 80 characters.");
const moneyField = z.coerce.number().min(0, "Enter an amount from 0 up.").max(1000000, "Keep the amount under 1000000.");

export const employeeFields = z.object({
  fullName: name,
  jobTitle: title,
  departmentId: z.string().min(1, "Choose a department."),
  hireDate: z.string().min(1, "Enter the hire date."),
  contractType: z.string().min(1, "Choose a contract type."),
  qualifications: z.string().trim().max(500, "Keep qualifications under 500 characters."),
  licenseNumber: z.string().trim().max(40, "Keep the license number under 40 characters."),
  licenseExpiry: z.string(),
  basicSalary: moneyField,
  allowances: moneyField,
  userId: z.string(),
  active: z.boolean(),
});

export const leaveReason = z.string().trim().min(3, "Enter a reason.").max(500, "Keep the reason under 500 characters.");

export const postingFields = z.object({
  title,
  departmentId: z.string().min(1, "Choose a department."),
  description: z.string().trim().max(500, "Keep the description under 500 characters."),
});

export const applicantFields = z.object({
  fullName: name,
  email: z.string().trim().email("Enter a valid email.").max(120),
});
