import type { AppRole } from "@/lib/permissions";

export function canMaintainChart(role: AppRole) {
  return role === "ADMIN" || role === "DOCTOR" || role === "NURSE";
}

export function canWriteClinicalNote(role: AppRole) {
  return role === "DOCTOR";
}

export function canWriteVitals(role: AppRole) {
  return role === "NURSE";
}
