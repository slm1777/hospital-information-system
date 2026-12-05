import type { AppRole } from "@/lib/permissions";

export function canAdmit(role: AppRole) {
  return role === "ADMIN" || role === "RECEPTIONIST" || role === "NURSE" || role === "DOCTOR";
}

export function canTransfer(role: AppRole) {
  return canAdmit(role);
}

export function canDischarge(role: AppRole) {
  return canAdmit(role);
}

export function canReleaseBed(role: AppRole) {
  return role === "ADMIN" || role === "NURSE";
}
