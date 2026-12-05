import type { AppRole } from "@/lib/permissions";

export function canStoreImages(role: AppRole) {
  return role === "RADIOLOGIST";
}
