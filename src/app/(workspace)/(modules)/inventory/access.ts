import type { AppRole } from "@/lib/permissions";

export function canManageInventory(role: AppRole) {
  return role === "ADMIN" || role === "INVENTORY_MANAGER";
}
