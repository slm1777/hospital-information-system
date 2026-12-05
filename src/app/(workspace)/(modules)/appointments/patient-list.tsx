import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { formatClock, formatLocalDate, statusLabels, type AppointmentStatusName } from "./time";

export async function PatientAppointments({
  patientId,
  viewerId,
}: {
  patientId: string;
  viewerId: string;
}) {
  const appointments = await prisma.appointment.findMany({
    where: { patientId },
    orderBy: { startsAt: "desc" },
    include: {
      doctor: { select: { name: true } },
      department: { select: { name: true } },
    },
  });
  await logAction({
    userId: viewerId,
    action: "VIEW",
    entity: "Appointment",
    entityId: patientId,
    details: { scope: "patient" },
  });

  if (appointments.length === 0) {
    return <p className="text-sm text-slate-600">No appointments for this patient.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-blue-100 bg-white">
      <table className="w-full border-collapse text-left text-sm">
        <thead className="bg-blue-50 text-blue-950">
          <tr>
            {["Date", "Time", "Doctor", "Clinic", "Status"].map((header) => (
              <th key={header} className="px-3 py-2 font-medium">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {appointments.map((appointment) => (
            <tr key={appointment.id} className="border-t border-blue-50">
              <td className="px-3 py-2">{formatLocalDate(appointment.startsAt)}</td>
              <td className="px-3 py-2">{formatClock(appointment.startsAt)}</td>
              <td className="px-3 py-2">{appointment.doctor.name}</td>
              <td className="px-3 py-2">{appointment.department.name}</td>
              <td className="px-3 py-2">{statusLabels[appointment.status as AppointmentStatusName]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
