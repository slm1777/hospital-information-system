import Link from "next/link";
import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { canCancelAppointment, canCheckIn } from "../access";
import { cancelAction, checkInAction, noShowAction } from "../actions";
import { AppointmentNav } from "../nav";
import { endOfLocalDay, formatClock, startOfLocalDay, statusLabels, type AppointmentStatusName } from "../time";

export default function TodayPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Today searchParams={searchParams} />
    </Suspense>
  );
}

async function Today({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireModule("appointments");
  const error = (await searchParams).error;
  const now = new Date();
  const appointments = await prisma.appointment.findMany({
    where: { startsAt: { gte: startOfLocalDay(now), lte: endOfLocalDay(now) } },
    orderBy: { startsAt: "asc" },
    include: {
      patient: { select: { id: true, fullName: true, mrn: true } },
      doctor: { select: { name: true } },
      department: { select: { name: true } },
    },
  });
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "Appointment",
    entityId: "today",
  });

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">Today</h1>
        <p className="text-sm text-slate-600">Reception list for every clinic.</p>
      </div>
      <AppointmentNav current="/appointments/today" />
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {appointments.length === 0 ? (
        <p className="text-sm text-slate-600">No appointments today.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-blue-100 bg-white">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-blue-50 text-blue-950">
              <tr>
                {["Time", "Patient", "Doctor", "Clinic", "Status", ""].map((header) => (
                  <th key={header || "actions"} className="px-3 py-2 font-medium">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {appointments.map((appointment) => (
                <tr key={appointment.id} className="border-t border-blue-50">
                  <td className="px-3 py-2">{formatClock(appointment.startsAt)}</td>
                  <td className="px-3 py-2">
                    <Link href={`/patients/${appointment.patient.id}?tab=appointments`} className="font-medium text-blue-800">
                      {appointment.patient.fullName}
                    </Link>
                    <span className="text-slate-600"> · {appointment.patient.mrn}</span>
                  </td>
                  <td className="px-3 py-2">{appointment.doctor.name}</td>
                  <td className="px-3 py-2">{appointment.department.name}</td>
                  <td className="px-3 py-2">{statusLabels[appointment.status as AppointmentStatusName]}</td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap gap-3">
                      <Link href={`/journey/appointments/${appointment.id}`} className="font-medium text-blue-800">
                        Journey
                      </Link>
                      {canCheckIn(user.role) && appointment.status === "BOOKED" ? (
                        <form action={checkInAction}>
                          <input type="hidden" name="appointmentId" value={appointment.id} />
                          <button type="submit" className="font-medium text-blue-800">
                            Check in
                          </button>
                        </form>
                      ) : null}
                      {canCancelAppointment(user.role) &&
                      (appointment.status === "BOOKED" || appointment.status === "CHECKED_IN") ? (
                        <form action={noShowAction}>
                          <input type="hidden" name="appointmentId" value={appointment.id} />
                          <button type="submit" className="text-blue-800">
                            No-show
                          </button>
                        </form>
                      ) : null}
                      {canCancelAppointment(user.role) &&
                      (appointment.status === "BOOKED" ||
                        appointment.status === "CHECKED_IN" ||
                        appointment.status === "IN_CONSULTATION") ? (
                        <form action={cancelAction}>
                          <input type="hidden" name="appointmentId" value={appointment.id} />
                          <input type="hidden" name="returnTo" value="/appointments/today" />
                          <button type="submit" className="text-blue-800">
                            Cancel
                          </button>
                        </form>
                      ) : null}
                    </div>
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
