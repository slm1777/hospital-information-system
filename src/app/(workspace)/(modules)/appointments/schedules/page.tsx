import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { canManageSchedules } from "../access";
import { removeScheduleAction } from "../actions";
import { ScheduleForm } from "../forms";
import { AppointmentNav } from "../nav";
import { formatMinutes, weekdayLabels, type WeekdayName } from "../time";

export default function SchedulesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Schedules searchParams={searchParams} />
    </Suspense>
  );
}

async function Schedules({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireModule("appointments");
  const error = (await searchParams).error;
  const canEdit = canManageSchedules(user.role);
  const [schedules, doctors, departments] = await Promise.all([
    prisma.doctorSchedule.findMany({
      where: user.role === "DOCTOR" ? { doctorId: user.id } : {},
      orderBy: [{ doctor: { name: "asc" } }, { weekday: "asc" }],
      include: {
        doctor: { select: { name: true } },
        department: { select: { name: true } },
      },
    }),
    prisma.user.findMany({
      where: { role: "DOCTOR", active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.department.findMany({
      where: { type: "CLINICAL" },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">Clinic schedules</h1>
        <p className="text-sm text-slate-600">Working day, hours, and slot length for each doctor and clinic.</p>
      </div>
      <AppointmentNav current="/appointments/schedules" />
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {canEdit ? (
        <section className="rounded-lg border border-blue-100 bg-white p-4">
          <ScheduleForm
            doctors={doctors}
            departments={departments}
            lockedDoctorId={user.role === "DOCTOR" ? user.id : undefined}
          />
        </section>
      ) : null}
      {schedules.length === 0 ? (
        <p className="text-sm text-slate-600">No clinic hours yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-blue-100 bg-white">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-blue-50 text-blue-950">
              <tr>
                {["Doctor", "Clinic", "Day", "Hours", "Slot", ""].map((header) => (
                  <th key={header || "actions"} className="px-3 py-2 font-medium">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {schedules.map((schedule) => (
                <tr key={schedule.id} className="border-t border-blue-50">
                  <td className="px-3 py-2">{schedule.doctor.name}</td>
                  <td className="px-3 py-2">{schedule.department.name}</td>
                  <td className="px-3 py-2">{weekdayLabels[schedule.weekday as WeekdayName]}</td>
                  <td className="px-3 py-2">
                    {formatMinutes(schedule.startMinutes)}–{formatMinutes(schedule.endMinutes)}
                  </td>
                  <td className="px-3 py-2">{schedule.slotMinutes} min</td>
                  <td className="px-3 py-2">
                    {canEdit && (user.role !== "DOCTOR" || schedule.doctorId === user.id) ? (
                      <form action={removeScheduleAction}>
                        <input type="hidden" name="scheduleId" value={schedule.id} />
                        <button type="submit" className="text-blue-800">
                          Remove
                        </button>
                      </form>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
