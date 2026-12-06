import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { idleTimeoutMs } from "@/lib/session-policy";
import type { AppRole } from "@/lib/permissions";

export function chartReturnPath(patientId: string, value: string | null) {
  const fallback = `/patients/${patientId}`;
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\") || value.includes("://")) {
    return fallback;
  }
  const allowed =
    value.startsWith(`/patients/${patientId}`) ||
    value.startsWith("/radiology/") ||
    value.startsWith("/pacs/");
  return allowed ? value : fallback;
}

export async function doctorMayOpen(userId: string, patientId: string, now = new Date()) {
  const since = new Date(now.getTime() - idleTimeoutMs);
  const [encounter, appointment, admission, order, glass] = await Promise.all([
    prisma.encounter.findFirst({ where: { patientId, doctorId: userId }, select: { id: true } }),
    prisma.appointment.findFirst({ where: { patientId, doctorId: userId }, select: { id: true } }),
    prisma.admission.findFirst({ where: { patientId, doctorId: userId }, select: { id: true } }),
    prisma.order.findFirst({ where: { patientId, orderedById: userId }, select: { id: true } }),
    prisma.breakGlass.findFirst({
      where: { userId, patientId, createdAt: { gte: since } },
      select: { id: true },
    }),
  ]);
  return Boolean(encounter || appointment || admission || order || glass);
}

export async function requireChartAccess(
  user: { id: string; role: AppRole },
  patientId: string,
  nextPath: string,
) {
  if (user.role !== "DOCTOR") {
    return;
  }
  if (await doctorMayOpen(user.id, patientId)) {
    return;
  }
  const next = chartReturnPath(patientId, nextPath);
  redirect(`/patients/${patientId}/break-glass?next=${encodeURIComponent(next)}`);
}
