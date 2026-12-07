import type { CdssFacts } from "@/lib/cdss/types";
import { drugInteractions } from "@/lib/cdss/interactions";

export function facts(overrides: Partial<CdssFacts> = {}): CdssFacts {
  return {
    now: new Date("2026-12-07T12:00:00Z"),
    patientId: "patient-1",
    dateOfBirth: new Date("1990-06-15T00:00:00Z"),
    allergies: [],
    activeDrugs: [],
    weightKg: 70,
    vitals: null,
    immunizations: [],
    diagnoses: [],
    labs: [],
    interactions: drugInteractions,
    ...overrides,
  };
}
