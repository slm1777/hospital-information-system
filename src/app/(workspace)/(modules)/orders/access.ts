import type { AppRole } from "@/lib/permissions";

export function canPlaceOrder(role: AppRole) {
  return role === "ADMIN" || role === "DOCTOR";
}
