"use server";

import { redirect } from "next/navigation";
import { requireModule } from "@/lib/session";
import { canManageSchedules } from "./access";
import { bookAppointment, changeAppointmentStatus, removeSchedule, saveSchedule, startConsultation } from "./records";
import { minutesFromClock } from "./time";

function back(path: string, error?: string): never {
  const target = error ? `${path}${path.includes("?") ? "&" : "?"}error=${encodeURIComponent(error)}` : path;
  redirect(target);
}

export async function saveScheduleAction(
  _previous: { error?: string },
  formData: FormData,
): Promise<{ error?: string }> {
  const user = await requireModule("appointments");
  if (!canManageSchedules(user.role)) {
    redirect("/access-denied");
  }
  const startMinutes = minutesFromClock(String(formData.get("start") ?? ""));
  const endMinutes = minutesFromClock(String(formData.get("end") ?? ""));
  const slotMinutes = Number(formData.get("slotMinutes"));
  if (startMinutes === null || endMinutes === null || !Number.isInteger(slotMinutes)) {
    return { error: "Enter the clinic start, end, and slot length." };
  }
  const result = await saveSchedule(user, {
    doctorId: String(formData.get("doctorId") ?? ""),
    departmentId: String(formData.get("departmentId") ?? ""),
    weekday: String(formData.get("weekday") ?? ""),
    startMinutes,
    endMinutes,
    slotMinutes,
  });
  if ("error" in result) {
    return result;
  }
  redirect("/appointments/schedules");
}

export async function removeScheduleAction(formData: FormData) {
  const user = await requireModule("appointments");
  if (!canManageSchedules(user.role)) {
    redirect("/access-denied");
  }
  const result = await removeSchedule(user, String(formData.get("scheduleId") ?? ""));
  back("/appointments/schedules", "error" in result ? result.error : undefined);
}

export async function bookAppointmentAction(
  _previous: { error?: string },
  formData: FormData,
): Promise<{ error?: string }> {
  const user = await requireModule("appointments");
  const startsAt = new Date(String(formData.get("startsAt") ?? ""));
  if (Number.isNaN(startsAt.getTime())) {
    return { error: "Choose an open slot." };
  }
  const result = await bookAppointment(user, {
    departmentId: String(formData.get("departmentId") ?? ""),
    doctorId: String(formData.get("doctorId") ?? ""),
    patientId: String(formData.get("patientId") ?? ""),
    startsAt,
  });
  if ("error" in result) {
    return result;
  }
  redirect("/appointments/today");
}

export async function checkInAction(formData: FormData) {
  const user = await requireModule("appointments");
  const result = await changeAppointmentStatus(user, String(formData.get("appointmentId") ?? ""), "CHECKED_IN");
  back("/appointments/today", "error" in result ? result.error : undefined);
}

export async function cancelAction(formData: FormData) {
  const user = await requireModule("appointments");
  const returnTo = String(formData.get("returnTo") ?? "/appointments/today");
  const result = await changeAppointmentStatus(user, String(formData.get("appointmentId") ?? ""), "CANCELLED");
  back(returnTo.startsWith("/appointments") ? returnTo : "/appointments/today", "error" in result ? result.error : undefined);
}

export async function noShowAction(formData: FormData) {
  const user = await requireModule("appointments");
  const result = await changeAppointmentStatus(user, String(formData.get("appointmentId") ?? ""), "NO_SHOW");
  back("/appointments/today", "error" in result ? result.error : undefined);
}

export async function completeAction(formData: FormData) {
  const user = await requireModule("appointments");
  const result = await changeAppointmentStatus(user, String(formData.get("appointmentId") ?? ""), "COMPLETED");
  back("/appointments/mine", "error" in result ? result.error : undefined);
}

export async function startConsultationAction(formData: FormData) {
  const user = await requireModule("appointments");
  const result = await startConsultation(user, String(formData.get("appointmentId") ?? ""));
  if ("error" in result) {
    back("/appointments/mine", result.error);
  }
  redirect(`/patients/${result.patientId}/emr/encounters/${result.encounterId}`);
}
