import Link from "next/link";
import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { AdmitForm } from "../forms";
import { bedTypeLabels, type BedTypeName } from "../labels";
import { AdmissionNav } from "../nav";

export default function AdmitPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; patient?: string; doctor?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Admit searchParams={searchParams} />
    </Suspense>
  );
}

async function Admit({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; patient?: string; doctor?: string }>;
}) {
  const user = await requireModule("admissions");
  const params = await searchParams;
  const query = params.q?.trim() ?? "";
  const patients = query.length >= 2
    ? await prisma.patient.findMany({
        where: { OR: [{ mrn: { contains: query } }, { fullName: { contains: query } }] },
        orderBy: { fullName: "asc" },
        take: 8,
        select: { id: true, fullName: true, mrn: true },
      })
    : [];
  const selectedPatient = params.patient
    ? await prisma.patient.findUnique({
        where: { id: params.patient },
        select: { id: true, fullName: true, mrn: true },
      })
    : null;
  const doctors = selectedPatient
    ? await prisma.user.findMany({
        where: { role: "DOCTOR", active: true },
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      })
    : [];
  const doctorId = params.doctor || (user.role === "DOCTOR" ? user.id : "");
  const selectedDoctor = doctors.find((doctor) => doctor.id === doctorId) ?? null;
  const beds = selectedPatient && selectedDoctor
    ? await prisma.bed.findMany({
        where: { status: "AVAILABLE" },
        orderBy: [{ ward: { name: "asc" } }, { number: "asc" }],
        include: { ward: { select: { name: true } } },
      })
    : [];

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">Admit a patient</h1>
        <p className="text-sm text-slate-600">Patient, admitting doctor, diagnosis, and an available bed.</p>
      </div>
      <AdmissionNav current="/admissions/admit" />

      <section className="rounded-lg border border-blue-100 bg-white p-4">
        <h2 className="mb-3 font-semibold text-blue-950">1. Patient</h2>
        <form action="/admissions/admit" method="get" className="mb-4 flex gap-2" role="search">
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
        <ul className="flex flex-col gap-2 text-sm">
          {patients.map((patient) => (
            <li key={patient.id}>
              <Link href={`/admissions/admit?q=${encodeURIComponent(query)}&patient=${patient.id}`} className="font-medium text-blue-800">
                {patient.fullName}
              </Link>
              <span className="text-slate-600"> · {patient.mrn}</span>
            </li>
          ))}
        </ul>
        {selectedPatient ? (
          <p className="mt-3 text-sm">
            Selected: {selectedPatient.fullName} · {selectedPatient.mrn}
          </p>
        ) : null}
      </section>

      {selectedPatient ? (
        <section className="rounded-lg border border-blue-100 bg-white p-4">
          <h2 className="mb-3 font-semibold text-blue-950">2. Admitting doctor</h2>
          <div className="flex flex-wrap gap-2">
            {doctors.map((doctor) => (
              <Link
                key={doctor.id}
                href={`/admissions/admit?patient=${selectedPatient.id}&doctor=${doctor.id}`}
                className={`rounded-md border px-3 py-1.5 text-sm ${
                  selectedDoctor?.id === doctor.id ? "border-blue-700 bg-blue-700 text-white" : "border-blue-100 text-blue-900"
                }`}
              >
                {doctor.name}
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {selectedPatient && selectedDoctor ? (
        <section className="rounded-lg border border-blue-100 bg-white p-4">
          <h2 className="mb-3 font-semibold text-blue-950">3. Diagnosis and bed</h2>
          {beds.length === 0 ? (
            <p className="text-sm text-slate-600">Every bed is occupied, being cleaned, or in maintenance.</p>
          ) : (
            <AdmitForm
              patientId={selectedPatient.id}
              doctorId={selectedDoctor.id}
              beds={beds.map((bed) => ({
                id: bed.id,
                label: `${bed.ward.name} · Bed ${bed.number} · ${bedTypeLabels[bed.type as BedTypeName]}`,
              }))}
            />
          )}
        </section>
      ) : null}
    </main>
  );
}
