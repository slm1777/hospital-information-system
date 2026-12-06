import Link from "next/link";
import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { canCancelAppointment, canStartConsultation } from "../access";
import { cancelAction, completeAction, startConsultationAction } from "../actions";
import { AppointmentNav } from "../nav";
import { endOfLocalDay, formatClock, startOfLocalDay, statusLabels, type AppointmentStatusName } from "../time";

export default function MyPatientsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <MyPatients searchParams={searchParams} />
    </Suspense>
  );
}

async function MyPatients({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireModule("appointments");
  const error = (await searchParams).error;
  if (user.role !== "DOCTOR") {
    return (
      <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
        <h1 className="text-2xl font-semibold text-blue-950">My patients today</h1>
        <AppointmentNav current="/appointments/mine" />
        <p className="text-sm text-slate-600">
          This queue is the signed-in doctor’s list. The reception list is on{" "}
          <Link href="/appointments/today" className="font-medium text-blue-800">
            Today
          </Link>
          .
        </p>
      </main>
    );
  }

  const now = new Date();
  const appointments = await prisma.appointment.findMany({
    where: {
      doctorId: user.id,
      startsAt: { gte: startOfLocalDay(now), lte: endOfLocalDay(now) },
    },
    orderBy: { startsAt: "asc" },
    include: {
      patient: { select: { id: true, fullName: true, mrn: true } },
      department: { select: { name: true } },
    },
  });
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "Appointment",
    entityId: "mine",
    details: { doctorId: user.id },
  });

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">My patients today</h1>
        <p className="text-sm text-slate-600">Starting a consultation opens an outpatient encounter.</p>
      </div>
      <AppointmentNav current="/appointments/mine" />
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {appointments.length === 0 ? (
        <p className="text-sm text-slate-600">No appointments on your list today.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {appointments.map((appointment) => (
            <li key={appointment.id} className="rounded-lg border border-blue-100 bg-white p-4 text-sm">
              <p className="font-medium text-blue-950">
                {formatClock(appointment.startsAt)} · {appointment.patient.fullName}
              </p>
              <p className="text-slate-600">
                {appointment.patient.mrn} · {appointment.department.name} · {statusLabels[appointment.status as AppointmentStatusName]}
              </p>
              <div className="mt-3 flex flex-wrap gap-3">
                <Link href={`/journey/appointments/${appointment.id}`} className="font-medium text-blue-800">
                  Journey
                </Link>
                {canStartConsultation(user.role) && appointment.status === "CHECKED_IN" ? (
                  <form action={startConsultationAction}>
                    <input type="hidden" name="appointmentId" value={appointment.id} />
                    <button type="submit" className="font-medium text-blue-800">
                      Start consultation
                    </button>
                  </form>
                ) : null}
                {appointment.status === "IN_CONSULTATION" ? (
                  <>
                    {appointment.encounterId ? (
                      <Link
                        href={`/patients/${appointment.patient.id}/emr/encounters/${appointment.encounterId}`}
                        className="font-medium text-blue-800"
                      >
                        Open encounter
                      </Link>
                    ) : null}
                    <form action={completeAction}>
                      <input type="hidden" name="appointmentId" value={appointment.id} />
                      <button type="submit" className="text-blue-800">
                        Mark completed
                      </button>
                    </form>
                  </>
                ) : null}
                {canCancelAppointment(user.role) &&
                (appointment.status === "BOOKED" ||
                  appointment.status === "CHECKED_IN" ||
                  appointment.status === "IN_CONSULTATION") ? (
                  <form action={cancelAction}>
                    <input type="hidden" name="appointmentId" value={appointment.id} />
                    <input type="hidden" name="returnTo" value="/appointments/mine" />
                    <button type="submit" className="text-blue-800">
                      Cancel
                    </button>
                  </form>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
