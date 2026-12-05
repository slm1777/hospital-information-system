import type { AppRole } from "@/lib/permissions";

export function canOperateRadiology(role: AppRole) {
  return role === "RADIOLOGIST";
}

export function canSignReport(role: AppRole) {
  return role === "RADIOLOGIST";
}
