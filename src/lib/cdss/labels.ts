import type { CdssSeverity, CdssTrigger } from "./types";

export const triggerLabels: Record<CdssTrigger, string> = {
  medication_order: "Medication order",
  lab_result: "Lab result",
  vitals: "Vital signs",
  chart_open: "Opening a chart",
  diagnosis: "Diagnosis",
};

export const severityLabels: Record<CdssSeverity, string> = {
  info: "Info",
  warning: "Warning",
  critical: "Critical",
};
