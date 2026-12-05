import Link from "next/link";
import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { AdmissionNav } from "./nav";
import { loadCensus } from "./records";
import { formatWhen } from "./time";

export default function AdmissionsPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Census />
    </Suspense>
  );
}

async function Census() {
  const user = await requireModule("admissions");
  const [census, current] = await Promise.all([
    loadCensus(),
    prisma.admission.findMany({
      where: { status: "ADMITTED" },
      orderBy: { admittedAt: "asc" },
      include: {
        patient: { select: { id: true, fullName: true, mrn: true } },
        doctor: { select: { name: true } },
        bed: { select: { number: true, ward: { select: { name: true } } } },
      },
    }),
  ]);
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "Admission",
    entityId: "census",
  });

  const average =
    census.averageStayDays === null ? "No discharges yet" : `${census.averageStayDays.toFixed(1)} days`;

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">Admissions and beds</h1>
        <p className="text-sm text-slate-600">Occupancy is occupied beds divided by every bed on the ward.</p>
      </div>
      <AdmissionNav current="/admissions" />
      <section className="grid gap-3 sm:grid-cols-3">
        <Stat label="Admissions today" value={String(census.admissionsToday)} />
        <Stat label="Discharges today" value={String(census.dischargesToday)} />
        <Stat label="Average length of stay" value={average} />
      </section>
      <div className="overflow-x-auto rounded-lg border border-blue-100 bg-white">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-blue-50 text-blue-950">
            <tr>
              {["Ward", "Department", "Occupied", "Beds", "Occupancy"].map((header) => (
                <th key={header} className="px-3 py-2 font-medium">
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {census.wards.map((ward) => (
              <tr key={ward.id} className="border-t border-blue-50">
                <td className="px-3 py-2">
                  <Link href="/admissions/board" className="font-medium text-blue-800">
                    {ward.name}
                  </Link>
                </td>
                <td className="px-3 py-2">{ward.department}</td>
                <td className="px-3 py-2">{ward.occupied}</td>
                <td className="px-3 py-2">{ward.total}</td>
                <td className="px-3 py-2">{ward.occupancy}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <section className="flex flex-col gap-3">
        <h2 className="font-semibold text-blue-950">Inpatients</h2>
        {current.length === 0 ? (
          <p className="text-sm text-slate-600">No patients are admitted.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {current.map((admission) => (
              <li key={admission.id} className="rounded-lg border border-blue-100 bg-white px-4 py-3 text-sm">
                <Link href={`/admissions/${admission.id}`} className="font-medium text-blue-800">
                  {admission.patient.fullName}
                </Link>
                <span className="text-slate-600">
                  {" "}
                  · {admission.patient.mrn} · {admission.bed.ward.name} bed {admission.bed.number} · {admission.doctor.name} ·{" "}
                  {formatWhen(admission.admittedAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-blue-100 bg-white p-4">
      <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">{label}</p>
      <p className="mt-1 text-xl font-semibold text-blue-950">{value}</p>
    </div>
  );
}
