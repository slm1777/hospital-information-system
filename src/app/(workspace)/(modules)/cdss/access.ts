import type { AppRole } from "@/lib/permissions";

export function canManageCdss(role: AppRole) {
  return role === "ADMIN";
}
