import Link from "next/link";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { admissionStatusLabels, type AdmissionStatusName } from "./labels";
import { formatWhen } from "./time";

export async function PatientAdmissions({
  patientId,
  viewerId,
}: {
  patientId: string;
  viewerId: string;
}) {
  const admissions = await prisma.admission.findMany({
    where: { patientId },
    orderBy: { admittedAt: "desc" },
    include: {
      doctor: { select: { name: true } },
      bed: { select: { number: true, ward: { select: { name: true } } } },
    },
  });
  await logAction({
    userId: viewerId,
    action: "VIEW",
    entity: "Admission",
    entityId: patientId,
    details: { scope: "patient" },
  });

  if (admissions.length === 0) {
    return <p className="text-sm text-slate-600">No admissions for this patient.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-blue-100 bg-white">
      <table className="w-full border-collapse text-left text-sm">
        <thead className="bg-blue-50 text-blue-950">
          <tr>
            {["Admitted", "Doctor", "Ward", "Bed", "Status"].map((header) => (
              <th key={header} className="px-3 py-2 font-medium">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {admissions.map((admission) => (
            <tr key={admission.id} className="border-t border-blue-50">
              <td className="px-3 py-2">
                <Link href={`/admissions/${admission.id}`} className="font-medium text-blue-800">
                  {formatWhen(admission.admittedAt)}
                </Link>
              </td>
              <td className="px-3 py-2">{admission.doctor.name}</td>
              <td className="px-3 py-2">{admission.bed.ward.name}</td>
              <td className="px-3 py-2">{admission.bed.number}</td>
              <td className="px-3 py-2">{admissionStatusLabels[admission.status as AdmissionStatusName]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
