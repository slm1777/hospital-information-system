import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PatientAdmissions } from "../../admissions/patient-list";
import { PatientOrders } from "../../orders/patient-list";
import { PatientAppointments } from "../../appointments/patient-list";
import { EmrChart } from "../../emr/chart";
import { ConsentControl } from "../../emr/consent";
import { ReleasedLabResults } from "../../laboratory/results";
import { PatientInvoices } from "../../billing/patient-list";
import { DeliveredImagingReports } from "../../radiology/imaging";
import { logAction } from "@/lib/audit";
import { requireChartAccess } from "@/lib/break-glass";
import { canAccessModule, canEditPatients } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { bloodGroupLabels, formatDateOnly, sexLabels } from "../schema";

const tabs = [
  { id: "overview", label: "Overview" },
  { id: "emr", label: "EMR" },
  { id: "appointments", label: "Appointments" },
  { id: "admissions", label: "Admissions" },
  { id: "orders", label: "Orders" },
  { id: "results", label: "Results" },
  { id: "imaging", label: "Imaging" },
  { id: "billing", label: "Billing" },
] as const;

type TabId = (typeof tabs)[number]["id"];

export default function PatientProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <PatientProfile params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function PatientProfile({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await requireModule("patients");
  const { id } = await params;
  const query = await searchParams;
  const tab = tabs.some((item) => item.id === query.tab) ? (query.tab as TabId) : "overview";
  const patient = await prisma.patient.findUnique({ where: { id } });
  if (!patient) {
    notFound();
  }

  const next = tab === "overview" ? `/patients/${patient.id}` : `/patients/${patient.id}?tab=${tab}`;
  await requireChartAccess(user, patient.id, next);

  await logAction({
    userId: user.id,
    patientId: patient.id,
    action: "VIEW",
    entity: "Patient",
    entityId: patient.id,
    details: { tab },
  });

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-blue-800">{patient.mrn}</p>
          <h1 className="text-2xl font-semibold text-blue-950">{patient.fullName}</h1>
        </div>
        {canEditPatients(user.role) ? (
          <Link
            href={`/patients/${patient.id}/edit`}
            className="rounded-lg border border-blue-200 bg-white px-3 py-2 text-sm font-medium text-blue-900"
          >
            Edit
          </Link>
        ) : null}
      </div>

      <div className="flex gap-2 overflow-x-auto border-b border-blue-100">
        {tabs.map((item) => (
          <Link
            key={item.id}
            href={`/patients/${patient.id}?tab=${item.id}`}
            className={`shrink-0 border-b-2 px-3 py-2 text-sm ${
              tab === item.id
                ? "border-blue-700 font-medium text-blue-900"
                : "border-transparent text-slate-600"
            }`}
            aria-current={tab === item.id ? "page" : undefined}
          >
            {item.label}
          </Link>
        ))}
      </div>

      {tab === "emr" ? (
        canAccessModule(user.role, "emr") ? (
          <EmrChart patientId={patient.id} role={user.role} viewerId={user.id} />
        ) : (
          <p className="rounded-lg border border-blue-100 bg-white p-4 text-sm text-slate-600">
            Doctors and nurses keep the clinical chart on this tab.
          </p>
        )
      ) : tab === "appointments" ? (
        canAccessModule(user.role, "appointments") ? (
          <PatientAppointments patientId={patient.id} viewerId={user.id} />
        ) : (
          <p className="rounded-lg border border-blue-100 bg-white p-4 text-sm text-slate-600">
            Reception, nurses, and doctors keep the appointment list on this tab.
          </p>
        )
      ) : tab === "admissions" ? (
        canAccessModule(user.role, "admissions") ? (
          <PatientAdmissions patientId={patient.id} viewerId={user.id} />
        ) : (
          <p className="rounded-lg border border-blue-100 bg-white p-4 text-sm text-slate-600">
            Reception, nurses, and doctors keep the admission list on this tab.
          </p>
        )
      ) : tab === "orders" ? (
        canAccessModule(user.role, "orders") ? (
          <PatientOrders patientId={patient.id} viewerId={user.id} />
        ) : (
          <p className="rounded-lg border border-blue-100 bg-white p-4 text-sm text-slate-600">
            Doctors and nurses keep the order list on this tab.
          </p>
        )
      ) : tab === "results" ? (
        <section className="flex flex-col gap-3 rounded-lg border border-blue-100 bg-white p-4">
          <h3 className="text-lg font-semibold text-blue-950">Lab results</h3>
          <ReleasedLabResults patientId={patient.id} viewerId={user.id} />
        </section>
      ) : tab === "imaging" ? (
        <section className="flex flex-col gap-3 rounded-lg border border-blue-100 bg-white p-4">
          <h3 className="text-lg font-semibold text-blue-950">Imaging</h3>
          <DeliveredImagingReports patientId={patient.id} viewerId={user.id} role={user.role} />
        </section>
      ) : tab === "overview" ? (
        <dl className="grid gap-4 rounded-lg border border-blue-100 bg-white p-4 sm:grid-cols-2">
          <Item label="National ID" value={patient.nationalId} />
          <Item label="Date of birth" value={formatDateOnly(patient.dateOfBirth)} />
          <Item label="Sex" value={sexLabels[patient.sex]} />
          <Item label="Phone" value={patient.phone} />
          <Item label="Blood group" value={patient.bloodGroup ? bloodGroupLabels[patient.bloodGroup] : ""} />
          <Item label="Address" value={patient.address} />
          <Item label="Governorate" value={patient.governorate} />
          <Item label="City" value={patient.city} />
          <Item label="District" value={patient.district} />
          <Item label="Emergency contact" value={patient.emergencyContactName} />
          <Item label="Emergency phone" value={patient.emergencyContactPhone} />
          <Item label="Insurance provider" value={patient.insuranceProvider} />
          <Item label="Policy number" value={patient.policyNumber} />
          <Item label="Registered" value={patient.createdAt.toISOString().slice(0, 10)} />
          <div className="sm:col-span-2">
            <dt className="text-xs font-medium tracking-wide text-slate-500 uppercase">Sharing consent</dt>
            <dd className="mt-1">
              <ConsentControl
                patientId={patient.id}
                consent={patient.sharingConsent}
                canEdit={canEditPatients(user.role)}
                returnTo={`/patients/${patient.id}?tab=overview`}
              />
            </dd>
          </div>
        </dl>
      ) : (
        <PatientInvoices patientId={patient.id} viewerId={user.id} role={user.role} />
      )}
    </main>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium tracking-wide text-slate-500 uppercase">{label}</dt>
      <dd className="mt-1 text-sm">{value || "—"}</dd>
    </div>
  );
}
