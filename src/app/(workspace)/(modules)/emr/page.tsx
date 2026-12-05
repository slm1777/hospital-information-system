import Link from "next/link";
import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { ageLabel } from "./format";
import { sexLabels } from "../patients/schema";

export default function EmrPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <EmrSearch searchParams={searchParams} />
    </Suspense>
  );
}

async function EmrSearch({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const user = await requireModule("emr");
  const query = (await searchParams).q?.trim() ?? "";
  const patients = query
    ? await prisma.patient.findMany({
        where: {
          OR: [{ mrn: { contains: query } }, { fullName: { contains: query } }],
        },
        orderBy: { fullName: "asc" },
        take: 10,
        select: { id: true, mrn: true, fullName: true, sex: true, dateOfBirth: true },
      })
    : [];

  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "Emr",
    entityId: "search",
    details: { hasQuery: query.length > 0 },
  });

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">EMR</h1>
        <p className="text-sm text-slate-600">Open a patient chart.</p>
      </div>
      <form action="/emr" method="get" className="flex gap-2" role="search">
        <input
          type="search"
          name="q"
          defaultValue={query}
          placeholder="Search by MRN or name"
          aria-label="Search charts"
          className="h-9 min-w-0 flex-1 rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none focus:border-blue-500"
        />
        <button type="submit" className="rounded-lg border border-blue-200 bg-white px-3 text-sm font-medium text-blue-900">
          Search
        </button>
      </form>
      {query ? (
        patients.length === 0 ? (
          <p className="text-sm text-slate-600">No patients found.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-blue-50 rounded-lg border border-blue-100 bg-white">
            {patients.map((patient) => (
              <li key={patient.id}>
                <Link href={`/patients/${patient.id}?tab=emr`} className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3 text-sm">
                  <span className="font-medium text-blue-900">{patient.fullName}</span>
                  <span className="text-slate-600">
                    {patient.mrn} · {sexLabels[patient.sex]} · {ageLabel(patient.dateOfBirth)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )
      ) : (
        <p className="text-sm text-slate-600">Search by name or MRN to open a chart.</p>
      )}
    </main>
  );
}
