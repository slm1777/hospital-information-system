export const serviceCategories = ["CONSULTATION", "BED_DAY", "LAB", "RADIOLOGY", "DRUG", "PROCEDURE"] as const;

export type ServiceCategoryName = (typeof serviceCategories)[number];

export const categoryLabels: Record<ServiceCategoryName, string> = {
  CONSULTATION: "Consultation",
  BED_DAY: "Bed-day",
  LAB: "Laboratory",
  RADIOLOGY: "Radiology",
  DRUG: "Drug",
  PROCEDURE: "Procedure",
};

export const claimStatuses = ["DRAFT", "SUBMITTED", "APPROVED", "REJECTED", "PAID"] as const;

export type ClaimStatusName = (typeof claimStatuses)[number];

export const claimStatusLabels: Record<ClaimStatusName, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Submitted",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  PAID: "Paid",
};

export const paymentMethods = ["CASH", "CARD"] as const;
export const paymentKinds = ["PAYMENT", "REFUND"] as const;

export function isCategory(value: string): value is ServiceCategoryName {
  return serviceCategories.includes(value as ServiceCategoryName);
}
