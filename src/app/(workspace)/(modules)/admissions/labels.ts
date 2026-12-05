export const bedTypeLabels = {
  GENERAL: "General",
  ICU: "ICU",
  ISOLATION: "Isolation",
} as const;

export const bedStatusLabels = {
  AVAILABLE: "Available",
  OCCUPIED: "Occupied",
  CLEANING: "Cleaning",
  MAINTENANCE: "Maintenance",
} as const;

export const admissionStatusLabels = {
  ADMITTED: "Admitted",
  DISCHARGED: "Discharged",
} as const;

export type BedTypeName = keyof typeof bedTypeLabels;
export type BedStatusName = keyof typeof bedStatusLabels;
export type AdmissionStatusName = keyof typeof admissionStatusLabels;

export const bedTone: Record<BedStatusName, string> = {
  AVAILABLE: "border-emerald-200 bg-emerald-50 text-emerald-950",
  OCCUPIED: "border-blue-300 bg-blue-50 text-blue-950",
  CLEANING: "border-amber-200 bg-amber-50 text-amber-950",
  MAINTENANCE: "border-slate-300 bg-slate-100 text-slate-700",
};
