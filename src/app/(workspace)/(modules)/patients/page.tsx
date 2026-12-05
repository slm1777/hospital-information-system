import Link from "next/link";
import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { canEditPatients } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { formatDateOnly, sexLabels } from "./schema";

const pageSize = 10;

export default function PatientsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <PatientList searchParams={searchParams} />
    </Suspense>
  );
}

async function PatientList({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const user = await requireModule("patients");
  const params = await searchParams;
  const query = params.q?.trim() ?? "";
  const requestedPage = Number(params.page ?? "1");
  const page = Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1;

  const where = query
    ? {
        OR: [
          { mrn: { contains: query } },
          { fullName: { contains: query } },
          { nationalId: { contains: query } },
          { phone: { contains: query } },
        ],
      }
    : {};

  const total = await prisma.patient.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.min(page, pageCount);
  const patients = await prisma.patient.findMany({
    where,
    orderBy: { createdAt: "desc" },
    skip: (currentPage - 1) * pageSize,
    take: pageSize,
    select: {
      id: true,
      mrn: true,
      fullName: true,
      nationalId: true,
      dateOfBirth: true,
      sex: true,
      phone: true,
    },
  });

  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "Patient",
    entityId: "list",
    details: { page: currentPage, hasQuery: query.length > 0 },
  });

  const search = query ? `&q=${encodeURIComponent(query)}` : "";

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-blue-950">Patients</h1>
          <p className="text-sm text-slate-600">Master Patient Index</p>
        </div>
        {canEditPatients(user.role) ? (
          <Link
            href="/patients/new"
            className="rounded-lg bg-blue-700 px-3 py-2 text-sm font-medium text-white"
          >
            Register patient
          </Link>
        ) : null}
      </div>

      <form action="/patients" method="get" className="flex gap-2" role="search">
        <input
          type="search"
          name="q"
          defaultValue={query}
          placeholder="Search by MRN, name, national ID, or phone"
          aria-label="Search patients"
          className="h-9 min-w-0 flex-1 rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none focus:border-blue-500"
        />
        <button type="submit" className="rounded-lg border border-blue-200 bg-white px-3 text-sm font-medium text-blue-900">
          Search
        </button>
      </form>

      <div className="overflow-x-auto rounded-lg border border-blue-100 bg-white">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-blue-50 text-blue-950">
            <tr>
              <th className="px-4 py-2 font-medium">MRN</th>
              <th className="px-4 py-2 font-medium">Name</th>
              <th className="px-4 py-2 font-medium">National ID</th>
              <th className="px-4 py-2 font-medium">Date of birth</th>
              <th className="px-4 py-2 font-medium">Sex</th>
              <th className="px-4 py-2 font-medium">Phone</th>
            </tr>
          </thead>
          <tbody>
            {patients.length === 0 ? (
              <tr>
                <td className="px-4 py-6 text-slate-500" colSpan={6}>
                  No patients found.
                </td>
              </tr>
            ) : (
              patients.map((patient) => (
                <tr key={patient.id} className="border-t border-blue-50">
                  <td className="px-4 py-2">
                    <Link href={`/patients/${patient.id}`} className="font-medium text-blue-800">
                      {patient.mrn}
                    </Link>
                  </td>
                  <td className="px-4 py-2">{patient.fullName}</td>
                  <td className="px-4 py-2">{patient.nationalId}</td>
                  <td className="px-4 py-2">{formatDateOnly(patient.dateOfBirth)}</td>
                  <td className="px-4 py-2">{sexLabels[patient.sex]}</td>
                  <td className="px-4 py-2">{patient.phone}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-sm">
        <p className="text-slate-600">
          Page {currentPage} of {pageCount}
        </p>
        <div className="flex gap-3">
          {currentPage > 1 ? (
            <Link href={`/patients?page=${currentPage - 1}${search}`} className="text-blue-800">
              Previous
            </Link>
          ) : (
            <span className="text-slate-400">Previous</span>
          )}
          {currentPage < pageCount ? (
            <Link href={`/patients?page=${currentPage + 1}${search}`} className="text-blue-800">
              Next
            </Link>
          ) : (
            <span className="text-slate-400">Next</span>
          )}
        </div>
      </div>
    </main>
  );
}
