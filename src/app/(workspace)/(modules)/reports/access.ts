import type { AppRole } from "@/lib/permissions";

export const reportSections = ["overview", "clinical", "operations", "finance", "inventory", "hr"] as const;

export type ReportSection = (typeof reportSections)[number];

export type ClinicalScope = "all" | "lab" | "imaging";

export function sectionsFor(role: AppRole): ReportSection[] {
  if (role === "ADMIN") {
    return [...reportSections];
  }
  if (role === "DOCTOR" || role === "NURSE") {
    return ["overview", "clinical", "operations"];
  }
  if (role === "LAB_TECH" || role === "PATHOLOGIST" || role === "RADIOLOGIST") {
    return ["clinical"];
  }
  if (role === "RECEPTIONIST") {
    return ["overview", "operations"];
  }
  if (role === "ACCOUNTANT") {
    return ["finance"];
  }
  if (role === "INVENTORY_MANAGER" || role === "PHARMACIST") {
    return ["inventory"];
  }
  if (role === "HR_OFFICER") {
    return ["hr"];
  }
  return [];
}

export function clinicalScope(role: AppRole): ClinicalScope | null {
  if (role === "ADMIN" || role === "DOCTOR" || role === "NURSE") {
    return "all";
  }
  if (role === "LAB_TECH" || role === "PATHOLOGIST") {
    return "lab";
  }
  if (role === "RADIOLOGIST") {
    return "imaging";
  }
  return null;
}

export function medicinesOnly(role: AppRole) {
  return role === "PHARMACIST";
}
