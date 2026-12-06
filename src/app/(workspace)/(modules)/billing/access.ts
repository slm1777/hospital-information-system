import type { AppRole } from "@/lib/permissions";

export function canManageBilling(role: AppRole) {
  return role === "ADMIN" || role === "ACCOUNTANT";
}
