export const cdssTriggers = [
  "medication_order",
  "lab_result",
  "vitals",
  "chart_open",
  "diagnosis",
] as const;

export const cdssSeverities = ["info", "warning", "critical"] as const;

export type CdssTrigger = (typeof cdssTriggers)[number];
export type CdssSeverity = (typeof cdssSeverities)[number];

export type CdssAlertView = {
  key: string;
  ruleId: string;
  name: string;
  severity: CdssSeverity;
  message: string;
  suggestedAction: string;
};

export type CdssFacts = {
  now: Date;
  patientId: string;
  dateOfBirth: Date;
  allergies: { allergen: string; type: "DRUG" | "FOOD" | "ENVIRONMENTAL" }[];
  activeDrugs: string[];
  medicationOrder?: { name: string; dose: string };
  weightKg: number | null;
  vitals: {
    temperature: number | null;
    heartRate: number | null;
    respiratoryRate: number | null;
    bloodPressure: string;
    oxygenSaturation: number | null;
  } | null;
  immunizations: { vaccine: string; date: Date; doseNumber: number }[];
  diagnoses: { code: string; createdAt: Date }[];
  focusCodes?: string[];
  labs: {
    code: string;
    name: string;
    status: string;
    orderedAt: Date;
    releasedAt: Date | null;
    flag: string | null;
    value: number | null;
    unit: string;
    resultId: string | null;
  }[];
  interactions: {
    drugA: string;
    drugB: string;
    severity: "warning" | "critical";
    effect: string;
    suggestedAction: string;
  }[];
};

export type CdssRule = {
  id: string;
  name: string;
  trigger: CdssTrigger;
  severity: CdssSeverity;
  message: string;
  suggestedAction: string;
  condition: (facts: CdssFacts) => Omit<CdssAlertView, "ruleId" | "name">[];
};
