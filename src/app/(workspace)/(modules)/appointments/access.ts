import type { AppRole } from "@/lib/permissions";

export function canManageSchedules(role: AppRole) {
  return role === "ADMIN" || role === "RECEPTIONIST" || role === "DOCTOR";
}

export function canCheckIn(role: AppRole) {
  return role === "ADMIN" || role === "RECEPTIONIST" || role === "NURSE";
}

export function canStartConsultation(role: AppRole) {
  return role === "ADMIN" || role === "DOCTOR";
}

export function canCancelAppointment(role: AppRole) {
  return role === "ADMIN" || role === "RECEPTIONIST" || role === "NURSE" || role === "DOCTOR";
}
