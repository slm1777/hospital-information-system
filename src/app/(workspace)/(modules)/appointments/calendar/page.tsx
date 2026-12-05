import Link from "next/link";
import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { AppointmentNav } from "../nav";
import {
  blockingStatuses,
  endOfLocalDay,
  formatClock,
  formatLocalDate,
  parseLocalDate,
  slotsForSchedule,
  startOfLocalDay,
  statusLabels,
  weekdayOf,
  type AppointmentStatusName,
} from "../time";

export default function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ doctor?: string; date?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <DailyCalendar searchParams={searchParams} />
    </Suspense>
  );
}

async function DailyCalendar({
  searchParams,
}: {
  searchParams: Promise<{ doctor?: string; date?: string }>;
}) {
  const user = await requireModule("appointments");
  const params = await searchParams;
  const doctors = await prisma.user.findMany({
    where: { role: "DOCTOR", active: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
  const doctorId = params.doctor || (user.role === "DOCTOR" ? user.id : doctors[0]?.id) || "";
  const doctor = doctors.find((item) => item.id === doctorId) ?? null;
  const dateValue = params.date && parseLocalDate(params.date) ? params.date : formatLocalDate(new Date());
  const day = parseLocalDate(dateValue) ?? new Date();
  const now = new Date();
  const previous = new Date(day);
  previous.setDate(previous.getDate() - 1);
  const next = new Date(day);
  next.setDate(next.getDate() + 1);

  const schedules = doctor
    ? await prisma.doctorSchedule.findMany({
        where: { doctorId: doctor.id, weekday: weekdayOf(day) },
        include: { department: { select: { id: true, name: true } } },
      })
    : [];
  const appointments = doctor
    ? await prisma.appointment.findMany({
        where: {
          doctorId: doctor.id,
          startsAt: { gte: startOfLocalDay(day), lte: endOfLocalDay(day) },
          status: { in: blockingStatuses },
        },
        include: { patient: { select: { fullName: true, mrn: true } }, department: { select: { name: true } } },
      })
    : [];
  const byStart = new Map(appointments.map((item) => [item.startsAt.getTime(), item]));
  const slots = schedules.flatMap((schedule) =>
    slotsForSchedule(schedule, day).map((slot) => ({
      ...slot,
      departmentId: schedule.department.id,
      departmentName: schedule.department.name,
    })),
  );
  slots.sort((left, right) => left.startsAt.getTime() - right.startsAt.getTime());

  if (doctor) {
    await logAction({
      userId: user.id,
      action: "VIEW",
      entity: "Appointment",
      entityId: "calendar",
      details: { doctorId: doctor.id },
    });
  }

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">Daily calendar</h1>
        <p className="text-sm text-slate-600">{doctor ? doctor.name : "Choose a doctor"} · {dateValue}</p>
      </div>
      <AppointmentNav current="/appointments/calendar" />
      <form action="/appointments/calendar" method="get" className="flex flex-wrap gap-2">
        <select className="h-9 rounded-lg border border-blue-100 bg-white px-3 text-sm" name="doctor" defaultValue={doctorId}>
          {doctors.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
        <input className="h-9 rounded-lg border border-blue-100 px-3 text-sm" type="date" name="date" defaultValue={dateValue} />
        <button type="submit" className="rounded-lg border border-blue-200 px-3 text-sm text-blue-900">
          Show day
        </button>
        <Link href={`/appointments/calendar?doctor=${doctorId}&date=${formatLocalDate(previous)}`} className="px-2 py-2 text-sm text-blue-800">
          Previous
        </Link>
        <Link href={`/appointments/calendar?doctor=${doctorId}&date=${formatLocalDate(next)}`} className="px-2 py-2 text-sm text-blue-800">
          Next
        </Link>
      </form>
      {slots.length === 0 ? (
        <p className="text-sm text-slate-600">No clinic hours on this day.</p>
      ) : (
        <ul className="overflow-hidden rounded-lg border border-blue-100 bg-white">
          {slots.map((slot) => {
            const booked = byStart.get(slot.startsAt.getTime());
            return (
              <li key={`${slot.departmentId}-${slot.startsAt.toISOString()}`} className="flex flex-wrap items-center justify-between gap-2 border-t border-blue-50 px-4 py-3 text-sm first:border-t-0">
                <span className="font-medium text-blue-950">{formatClock(slot.startsAt)}</span>
                <span className="text-slate-600">{slot.departmentName}</span>
                {booked ? (
                  <span>
                    {booked.patient.fullName} · {booked.patient.mrn} · {statusLabels[booked.status as AppointmentStatusName]}
                  </span>
                ) : slot.startsAt.getTime() > now.getTime() ? (
                  <Link
                    href={`/appointments/book?department=${slot.departmentId}&doctor=${doctorId}&date=${dateValue}&slot=${encodeURIComponent(slot.startsAt.toISOString())}`}
                    className="font-medium text-blue-800"
                  >
                    Open
                  </Link>
                ) : (
                  <span className="text-slate-500">Passed</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
