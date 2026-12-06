import { z } from "zod";

export const sexValues = ["FEMALE", "MALE", "UNKNOWN"] as const;
export const bloodGroupValues = [
  "A_POSITIVE",
  "A_NEGATIVE",
  "B_POSITIVE",
  "B_NEGATIVE",
  "AB_POSITIVE",
  "AB_NEGATIVE",
  "O_POSITIVE",
  "O_NEGATIVE",
  "UNKNOWN",
] as const;

export const sexLabels: Record<(typeof sexValues)[number], string> = {
  FEMALE: "Female",
  MALE: "Male",
  UNKNOWN: "Unknown",
};

export const bloodGroupLabels: Record<(typeof bloodGroupValues)[number], string> = {
  A_POSITIVE: "A+",
  A_NEGATIVE: "A-",
  B_POSITIVE: "B+",
  B_NEGATIVE: "B-",
  AB_POSITIVE: "AB+",
  AB_NEGATIVE: "AB-",
  O_POSITIVE: "O+",
  O_NEGATIVE: "O-",
  UNKNOWN: "Unknown",
};

export const patientFields = z.object({
  nationalId: z.string().trim().min(1, "National ID is required").max(32),
  fullName: z.string().trim().min(1, "Full name is required").max(120),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date of birth is required"),
  sex: z.enum(sexValues),
  phone: z.string().trim().min(1, "Phone is required").max(30),
  address: z.string().trim().max(200),
  governorate: z.string().trim().max(80),
  city: z.string().trim().max(80),
  district: z.string().trim().max(80),
  emergencyContactName: z.string().trim().max(120),
  emergencyContactPhone: z.string().trim().max(30),
  insuranceProvider: z.string().trim().max(120),
  policyNumber: z.string().trim().max(60),
  bloodGroup: z.union([z.enum(bloodGroupValues), z.literal("")]),
});

export type PatientFieldValues = z.infer<typeof patientFields>;

export function parseDateOnly(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function formatDateOnly(value: Date) {
  return value.toISOString().slice(0, 10);
}

export function isFutureDate(value: Date) {
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return value.getTime() > today;
}

export function readPatientFields(formData: FormData): PatientFieldValues {
  return {
    nationalId: String(formData.get("nationalId") ?? ""),
    fullName: String(formData.get("fullName") ?? ""),
    dateOfBirth: String(formData.get("dateOfBirth") ?? ""),
    sex: String(formData.get("sex") ?? "") as PatientFieldValues["sex"],
    phone: String(formData.get("phone") ?? ""),
    address: String(formData.get("address") ?? ""),
    governorate: String(formData.get("governorate") ?? ""),
    city: String(formData.get("city") ?? ""),
    district: String(formData.get("district") ?? ""),
    emergencyContactName: String(formData.get("emergencyContactName") ?? ""),
    emergencyContactPhone: String(formData.get("emergencyContactPhone") ?? ""),
    insuranceProvider: String(formData.get("insuranceProvider") ?? ""),
    policyNumber: String(formData.get("policyNumber") ?? ""),
    bloodGroup: String(formData.get("bloodGroup") ?? "") as PatientFieldValues["bloodGroup"],
  };
}
