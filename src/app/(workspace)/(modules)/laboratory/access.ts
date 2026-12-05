import type { AppRole } from "@/lib/permissions";

export function canCollectSpecimen(role: AppRole) {
  return role === "LAB_TECH";
}

export function canEnterResult(role: AppRole) {
  return role === "LAB_TECH";
}

export function canVerifyResult(role: AppRole) {
  return role === "PATHOLOGIST";
}
