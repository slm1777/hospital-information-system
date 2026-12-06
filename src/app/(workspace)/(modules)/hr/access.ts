import type { AppRole } from "@/lib/permissions";

export function canManageHr(role: AppRole) {
  return role === "ADMIN" || role === "HR_OFFICER";
}
