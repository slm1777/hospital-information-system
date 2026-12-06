import type { AppRole } from "@/lib/permissions";

export function canDispense(role: AppRole) {
  return role === "PHARMACIST";
}

export function canRecordAdministration(role: AppRole) {
  return role === "NURSE";
}
