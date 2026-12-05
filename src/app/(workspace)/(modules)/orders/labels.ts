export const orderTypeLabels = {
  LAB: "Lab",
  RADIOLOGY: "Radiology",
  MEDICATION: "Medication",
} as const;

export const orderPriorityLabels = {
  ROUTINE: "Routine",
  URGENT: "Urgent",
  STAT: "STAT",
} as const;

export const orderStatusLabels = {
  ORDERED: "Ordered",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
} as const;

export const modalityLabels = {
  XRAY: "X-ray",
  CT: "CT",
  MRI: "MRI",
  US: "US",
} as const;

export const ageGroupLabels = {
  NEONATE: "Under 1 year",
  CHILD: "Child",
  ADULT: "Adult",
} as const;

export type OrderTypeName = keyof typeof orderTypeLabels;
export type OrderPriorityName = keyof typeof orderPriorityLabels;
export type OrderStatusName = keyof typeof orderStatusLabels;
export type ModalityName = keyof typeof modalityLabels;
export type AgeGroupName = keyof typeof ageGroupLabels;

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

export function formatPrice(price: number) {
  return price.toFixed(2);
}
