import { Prisma } from "@prisma/client";
import { logAction } from "@/lib/audit";
import { recordStep, recordVisitPaymentIfPaid, workflowMessage } from "@/lib/workflows/record";
import { postConsultationCharge } from "../billing/post";
import type { AppRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { canCancelAppointment, canCheckIn, canStartConsultation } from "./access";
import {
  blockingStatuses,
  parseLocalDate,
  slotKey,
  slotsForSchedule,
  weekdays,
  weekdayOf,
  type AppointmentStatusName,
  type WeekdayName,
} from "./time";

type Actor = { id: string; role: AppRole };

export async function saveSchedule(
  actor: Actor,
  input: {
    doctorId: string;
    departmentId: string;
    weekday: string;
    startMinutes: number;
    endMinutes: number;
    slotMinutes: number;
  },
) {
  const doctorId = actor.role === "DOCTOR" ? actor.id : input.doctorId;
  if (input.startMinutes >= input.endMinutes) {
    return { error: "Set the end time after the start time." };
  }
  if (input.slotMinutes < 5 || input.slotMinutes > 120) {
    return { error: "Slot length is between 5 and 120 minutes." };
  }
  if (input.endMinutes - input.startMinutes < input.slotMinutes) {
    return { error: "The clinic hours need room for at least one slot." };
  }

  const [doctor, department] = await Promise.all([
    prisma.user.findFirst({
      where: { id: doctorId, role: "DOCTOR", active: true },
      select: { id: true },
    }),
    prisma.department.findFirst({
      where: { id: input.departmentId, type: "CLINICAL" },
      select: { id: true },
    }),
  ]);
  if (!doctor || !department || !weekdays.includes(input.weekday as WeekdayName)) {
    return { error: "Choose an active doctor, a clinical department, and a weekday." };
  }
  const weekday = input.weekday as WeekdayName;

  const schedule = await prisma.doctorSchedule.upsert({
    where: {
      doctorId_departmentId_weekday: { doctorId, departmentId: department.id, weekday },
    },
    create: {
      doctorId,
      departmentId: department.id,
      weekday,
      startMinutes: input.startMinutes,
      endMinutes: input.endMinutes,
      slotMinutes: input.slotMinutes,
    },
    update: {
      startMinutes: input.startMinutes,
      endMinutes: input.endMinutes,
      slotMinutes: input.slotMinutes,
    },
  });
  await logAction({
    userId: actor.id,
    action: "UPDATE",
    entity: "DoctorSchedule",
    entityId: schedule.id,
    details: { doctorId, departmentId: department.id, weekday },
  });
  return { ok: true as const };
}

export async function removeSchedule(actor: Actor, scheduleId: string) {
  const schedule = await prisma.doctorSchedule.findUnique({ where: { id: scheduleId } });
  if (!schedule) {
    return { error: "That clinic day is no longer on the schedule." };
  }
  if (actor.role === "DOCTOR" && schedule.doctorId !== actor.id) {
    return { error: "A doctor updates their own clinic hours." };
  }
  await prisma.doctorSchedule.delete({ where: { id: schedule.id } });
  await logAction({
    userId: actor.id,
    action: "UPDATE",
    entity: "DoctorSchedule",
    entityId: schedule.id,
    details: { change: "removed", doctorId: schedule.doctorId },
  });
  return { ok: true as const };
}

export async function bookAppointment(
  actor: Actor,
  input: { departmentId: string; doctorId: string; patientId: string; startsAt: Date },
) {
  const day = new Date(input.startsAt.getFullYear(), input.startsAt.getMonth(), input.startsAt.getDate());
  const schedule = await prisma.doctorSchedule.findUnique({
    where: {
      doctorId_departmentId_weekday: {
        doctorId: input.doctorId,
        departmentId: input.departmentId,
        weekday: weekdayOf(day),
      },
    },
  });
  if (!schedule) {
    return { error: "That doctor has no clinic hours then." };
  }
  const match = slotsForSchedule(schedule, day).find((slot) => slot.startsAt.getTime() === input.startsAt.getTime());
  if (!match) {
    return { error: "Choose an open slot from the clinic hours." };
  }
  if (match.startsAt.getTime() <= Date.now()) {
    return { error: "Choose a slot that has not started." };
  }
  const patient = await prisma.patient.findUnique({ where: { id: input.patientId }, select: { id: true } });
  if (!patient) {
    return { error: "Choose a patient from the list." };
  }

  try {
    const appointment = await prisma.$transaction(async (tx) => {
      const doctorTaken = await tx.appointment.findFirst({
        where: {
          doctorId: input.doctorId,
          status: { in: blockingStatuses },
          startsAt: { lt: match.endsAt },
          endsAt: { gt: match.startsAt },
        },
        select: { id: true },
      });
      const patientTaken = await tx.appointment.findFirst({
        where: {
          patientId: patient.id,
          status: { in: blockingStatuses },
          startsAt: { lt: match.endsAt },
          endsAt: { gt: match.startsAt },
        },
        select: { id: true },
      });
      if (doctorTaken) {
        return { error: "That time is already booked." as const };
      }
      if (patientTaken) {
        return { error: "This patient already has an appointment at that time." as const };
      }
      return tx.appointment.create({
        data: {
          patientId: patient.id,
          doctorId: input.doctorId,
          departmentId: input.departmentId,
          startsAt: match.startsAt,
          endsAt: match.endsAt,
          status: "BOOKED",
          slotKey: slotKey(input.doctorId, match.startsAt),
        },
      });
    });
    if ("error" in appointment) {
      return appointment;
    }
    await logAction({
      userId: actor.id,
      action: "CREATE",
      entity: "Appointment",
      entityId: appointment.id,
      details: { doctorId: input.doctorId, patientId: patient.id },
    });
    await recordStep({ workflow: "outpatient", subjectId: appointment.id, to: "booked", userId: actor.id });
    return { ok: true as const, appointmentId: appointment.id };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "That time is already booked." };
    }
    throw error;
  }
}

export async function changeAppointmentStatus(
  actor: Actor,
  appointmentId: string,
  status: Extract<AppointmentStatusName, "CHECKED_IN" | "COMPLETED" | "CANCELLED" | "NO_SHOW">,
) {
  const appointment = await prisma.appointment.findUnique({ where: { id: appointmentId } });
  if (!appointment) {
    return { error: "This appointment is no longer available." };
  }

  const allowed =
    status === "CHECKED_IN"
      ? canCheckIn(actor.role) && appointment.status === "BOOKED"
      : status === "COMPLETED"
        ? canStartConsultation(actor.role) &&
          appointment.status === "IN_CONSULTATION" &&
          (actor.role === "ADMIN" || actor.id === appointment.doctorId)
        : canCancelAppointment(actor.role) &&
          (status === "CANCELLED"
            ? appointment.status === "BOOKED" || appointment.status === "CHECKED_IN" || appointment.status === "IN_CONSULTATION"
            : appointment.status === "BOOKED" || appointment.status === "CHECKED_IN");
  if (!allowed) {
    return { error: "This appointment cannot move to that status." };
  }

  const step = status === "CHECKED_IN" ? "checked_in" : status === "COMPLETED" ? "billing" : status === "NO_SHOW" ? "no_show" : "cancelled";
  try {
    await recordStep({ workflow: "outpatient", subjectId: appointment.id, to: step, userId: actor.id });
  } catch (error) {
    const message = workflowMessage(error);
    if (message) {
      return { error: message };
    }
    throw error;
  }

  await prisma.appointment.update({
    where: { id: appointment.id },
    data: {
      status,
      slotKey: status === "CANCELLED" || status === "NO_SHOW" ? null : appointment.slotKey,
    },
  });
  await logAction({
    userId: actor.id,
    action: "UPDATE",
    entity: "Appointment",
    entityId: appointment.id,
    details: { status },
  });
  if (status === "COMPLETED") {
    await postConsultationCharge(actor.id, appointment);
    await recordVisitPaymentIfPaid(appointment.encounterId, actor.id);
  }
  return { ok: true as const };
}

export async function startConsultation(actor: Actor, appointmentId: string) {
  if (!canStartConsultation(actor.role)) {
    return { error: "A doctor starts the consultation." };
  }
  const appointment = await prisma.appointment.findUnique({ where: { id: appointmentId } });
  if (!appointment) {
    return { error: "This appointment is no longer available." };
  }
  if (actor.role === "DOCTOR" && actor.id !== appointment.doctorId) {
    return { error: "A doctor starts their own consultation." };
  }
  if (appointment.encounterId) {
    return { ok: true as const, patientId: appointment.patientId, encounterId: appointment.encounterId };
  }
  if (appointment.status !== "CHECKED_IN") {
    return { error: "Check the patient in before the consultation." };
  }

  try {
    await recordStep({ workflow: "outpatient", subjectId: appointment.id, to: "consult", userId: actor.id });
  } catch (error) {
    const message = workflowMessage(error);
    if (message) {
      return { error: message };
    }
    throw error;
  }

  const visitDate = new Date(
    Date.UTC(appointment.startsAt.getFullYear(), appointment.startsAt.getMonth(), appointment.startsAt.getDate()),
  );
  const encounter = await prisma.$transaction(async (tx) => {
    const created = await tx.encounter.create({
      data: {
        patientId: appointment.patientId,
        doctorId: appointment.doctorId,
        visitDate,
        type: "OUTPATIENT",
      },
    });
    await tx.appointment.update({
      where: { id: appointment.id },
      data: { status: "IN_CONSULTATION", encounterId: created.id },
    });
    return created;
  });
  await logAction({
    userId: actor.id,
    action: "UPDATE",
    entity: "Appointment",
    entityId: appointment.id,
    details: { status: "IN_CONSULTATION" },
  });
  await logAction({
    userId: actor.id,
    action: "CREATE",
    entity: "Encounter",
    entityId: encounter.id,
    details: { appointmentId: appointment.id, patientId: appointment.patientId },
  });
  return { ok: true as const, patientId: appointment.patientId, encounterId: encounter.id };
}

export function localDateOrNull(value: string) {
  return parseLocalDate(value);
}
