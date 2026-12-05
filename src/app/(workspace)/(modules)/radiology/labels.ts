export const modalityLabels = {
  XRAY: "X-ray",
  CT: "CT",
  MRI: "MRI",
  US: "Ultrasound",
} as const;

export const stepLabels = {
  ORDERED: "Ordered",
  SCHEDULED: "Scheduled",
  ARRIVED: "Arrived",
  SCANNED: "Scanned",
  REPORTED: "Reported",
  DELIVERED: "Delivered",
} as const;

export const steps = ["ORDERED", "SCHEDULED", "ARRIVED", "SCANNED", "REPORTED", "DELIVERED"] as const;

export type RadiologyStepName = (typeof steps)[number];
export type ModalityName = keyof typeof modalityLabels;

export const sexLabels = {
  FEMALE: "Female",
  MALE: "Male",
  UNKNOWN: "Unknown",
} as const;
