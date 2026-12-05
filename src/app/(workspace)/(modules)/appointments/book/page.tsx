import Link from "next/link";
import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { BookForm } from "../forms";
import { AppointmentNav } from "../nav";
import { blockingStatuses, formatClock, formatLocalDate, parseLocalDate, slotsForSchedule, startOfLocalDay, endOfLocalDay, weekdayOf } from "../time";

export default function BookPage({
  searchParams,
}: {
  searchParams: Promise<{ department?: string; doctor?: string; date?: string; slot?: string; q?: string; patient?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <BookAppointment searchParams={searchParams} />
    </Suspense>
  );
}

async function BookAppointment({
  searchParams,
}: {
  searchParams: Promise<{ department?: string; doctor?: string; date?: string; slot?: string; q?: string; patient?: string }>;
}) {
  await requireModule("appointments");
  const params = await searchParams;
  const departmentId = params.department ?? "";
  const doctorId = params.doctor ?? "";
  const dateValue = params.date ?? formatLocalDate(new Date());
  const day = parseLocalDate(dateValue);
  const query = params.q?.trim() ?? "";
  const departments = await prisma.department.findMany({
    where: { type: "CLINICAL" },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
  const department = departments.find((item) => item.id === departmentId) ?? null;
  const doctorRows = department
    ? await prisma.doctorSchedule.findMany({
        where: { departmentId: department.id },
        select: { doctor: { select: { id: true, name: true, active: true } } },
      })
    : [];
  const doctors = [...new Map(doctorRows.filter((row) => row.doctor.active).map((row) => [row.doctor.id, row.doctor])).values()];
  const doctor = doctors.find((item) => item.id === doctorId) ?? null;
  const schedule = department && doctor && day
    ? await prisma.doctorSchedule.findUnique({
        where: {
          doctorId_departmentId_weekday: {
            doctorId: doctor.id,
            departmentId: department.id,
            weekday: weekdayOf(day),
          },
        },
      })
    : null;
  const taken = schedule && day
    ? await prisma.appointment.findMany({
        where: {
          doctorId: doctor?.id,
          status: { in: blockingStatuses },
          startsAt: { gte: startOfLocalDay(day), lte: endOfLocalDay(day) },
        },
        select: { startsAt: true },
      })
    : [];
  const takenAt = new Set(taken.map((item) => item.startsAt.getTime()));
  const now = new Date();
  const openSlots = schedule && day
    ? slotsForSchedule(schedule, day).filter((slot) => slot.startsAt.getTime() > now.getTime() && !takenAt.has(slot.startsAt.getTime()))
    : [];
  const selectedSlot = openSlots.find((slot) => slot.startsAt.toISOString() === params.slot) ?? null;
  const patients = selectedSlot && query.length >= 2
    ? await prisma.patient.findMany({
        where: { OR: [{ mrn: { contains: query } }, { fullName: { contains: query } }] },
        orderBy: { fullName: "asc" },
        take: 8,
        select: { id: true, fullName: true, mrn: true },
      })
    : [];
  const selectedPatient = selectedSlot && params.patient
    ? await prisma.patient.findUnique({
        where: { id: params.patient },
        select: { id: true, fullName: true, mrn: true },
      })
    : null;

  const keep = new URLSearchParams();
  if (department) keep.set("department", department.id);
  if (doctor) keep.set("doctor", doctor.id);
  if (day) keep.set("date", dateValue);

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">Book an appointment</h1>
        <p className="text-sm text-slate-600">Department, doctor, open slot, then the patient.</p>
      </div>
      <AppointmentNav current="/appointments/book" />

      <section className="rounded-lg border border-blue-100 bg-white p-4">
        <h2 className="mb-3 font-semibold text-blue-950">1. Department</h2>
        <div className="flex flex-wrap gap-2">
          {departments.map((item) => (
            <Link
              key={item.id}
              href={`/appointments/book?department=${item.id}&date=${dateValue}`}
              className={`rounded-md border px-3 py-1.5 text-sm ${
                department?.id === item.id ? "border-blue-700 bg-blue-700 text-white" : "border-blue-100 text-blue-900"
              }`}
            >
              {item.name}
            </Link>
          ))}
        </div>
      </section>

      {department ? (
        <section className="rounded-lg border border-blue-100 bg-white p-4">
          <h2 className="mb-3 font-semibold text-blue-950">2. Doctor</h2>
          {doctors.length === 0 ? (
            <p className="text-sm text-slate-600">No doctor has clinic hours in this department yet.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {doctors.map((item) => (
                <Link
                  key={item.id}
                  href={`/appointments/book?department=${department.id}&doctor=${item.id}&date=${dateValue}`}
                  className={`rounded-md border px-3 py-1.5 text-sm ${
                    doctor?.id === item.id ? "border-blue-700 bg-blue-700 text-white" : "border-blue-100 text-blue-900"
                  }`}
                >
                  {item.name}
                </Link>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {department && doctor ? (
        <section className="rounded-lg border border-blue-100 bg-white p-4">
          <h2 className="mb-3 font-semibold text-blue-950">3. Open slot</h2>
          <form action="/appointments/book" method="get" className="mb-4 flex gap-2">
            <input type="hidden" name="department" value={department.id} />
            <input type="hidden" name="doctor" value={doctor.id} />
            <input className="h-9 rounded-lg border border-blue-100 px-3 text-sm" type="date" name="date" defaultValue={dateValue} />
            <button type="submit" className="rounded-lg border border-blue-200 px-3 text-sm text-blue-900">
              Show slots
            </button>
          </form>
          {!schedule ? (
            <p className="text-sm text-slate-600">This doctor has no clinic hours on that day.</p>
          ) : openSlots.length === 0 ? (
            <p className="text-sm text-slate-600">Every remaining slot is booked.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {openSlots.map((slot) => {
                const iso = slot.startsAt.toISOString();
                const next = new URLSearchParams(keep);
                next.set("slot", iso);
                return (
                  <Link
                    key={iso}
                    href={`/appointments/book?${next.toString()}`}
                    className={`rounded-md border px-3 py-1.5 text-sm ${
                      selectedSlot?.startsAt.getTime() === slot.startsAt.getTime()
                        ? "border-blue-700 bg-blue-700 text-white"
                        : "border-blue-100 text-blue-900"
                    }`}
                  >
                    {formatClock(slot.startsAt)}
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      ) : null}

      {selectedSlot && department && doctor ? (
        <section className="rounded-lg border border-blue-100 bg-white p-4">
          <h2 className="mb-3 font-semibold text-blue-950">4. Patient</h2>
          <form action="/appointments/book" method="get" className="mb-4 flex gap-2" role="search">
            {Array.from(keep.entries()).map(([name, value]) => (
              <input key={name} type="hidden" name={name} value={value} />
            ))}
            <input type="hidden" name="slot" value={selectedSlot.startsAt.toISOString()} />
            <input
              className="h-9 min-w-0 flex-1 rounded-lg border border-blue-100 px-3 text-sm"
              type="search"
              name="q"
              defaultValue={query}
              placeholder="Search by MRN or name"
              aria-label="Search patients"
            />
            <button type="submit" className="rounded-lg border border-blue-200 px-3 text-sm text-blue-900">
              Search
            </button>
          </form>
          <ul className="mb-4 flex flex-col gap-2 text-sm">
            {patients.map((item) => {
              const next = new URLSearchParams(keep);
              next.set("slot", selectedSlot.startsAt.toISOString());
              next.set("q", query);
              next.set("patient", item.id);
              return (
                <li key={item.id}>
                  <Link href={`/appointments/book?${next.toString()}`} className="font-medium text-blue-800">
                    {item.fullName}
                  </Link>
                  <span className="text-slate-600"> · {item.mrn}</span>
                </li>
              );
            })}
          </ul>
          {selectedPatient ? (
            <div className="rounded-md bg-blue-50 p-3 text-sm">
              <p>
                {selectedPatient.fullName} · {selectedPatient.mrn}
              </p>
              <p className="text-slate-600">
                {department.name} · {doctor.name} · {dateValue} {formatClock(selectedSlot.startsAt)}
              </p>
              <div className="mt-3">
                <BookForm
                  departmentId={department.id}
                  doctorId={doctor.id}
                  patientId={selectedPatient.id}
                  startsAt={selectedSlot.startsAt.toISOString()}
                />
              </div>
            </div>
          ) : null}
        </section>
      ) : null}
    </main>
  );
}
