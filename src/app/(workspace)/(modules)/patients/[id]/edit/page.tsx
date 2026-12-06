import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireChartAccess } from "@/lib/break-glass";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { canEditPatients } from "@/lib/permissions";
import { redirect } from "next/navigation";
import { updatePatient } from "../../actions";
import { PatientForm } from "../../patient-form";
import { formatDateOnly, type PatientFieldValues } from "../../schema";

export default function EditPatientPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <EditPatientForm params={params} />
    </Suspense>
  );
}

async function EditPatientForm({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireModule("patients");
  if (!canEditPatients(user.role)) {
    redirect("/access-denied");
  }

  const { id } = await params;
  const patient = await prisma.patient.findUnique({ where: { id } });
  if (!patient) {
    notFound();
  }
  await requireChartAccess(user, patient.id, `/patients/${patient.id}/edit`);

  const initial: PatientFieldValues = {
    nationalId: patient.nationalId,
    fullName: patient.fullName,
    dateOfBirth: formatDateOnly(patient.dateOfBirth),
    sex: patient.sex,
    phone: patient.phone,
    address: patient.address,
    governorate: patient.governorate,
    city: patient.city,
    district: patient.district,
    emergencyContactName: patient.emergencyContactName,
    emergencyContactPhone: patient.emergencyContactPhone,
    insuranceProvider: patient.insuranceProvider,
    policyNumber: patient.policyNumber,
    bloodGroup: patient.bloodGroup ?? "",
  };

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-10">
      <div>
        <p className="text-sm font-medium text-blue-800">{patient.mrn}</p>
        <h1 className="text-2xl font-semibold text-blue-950">Edit patient</h1>
      </div>
      <PatientForm
        action={updatePatient}
        initial={initial}
        patientId={patient.id}
        submitLabel="Save changes"
      />
    </main>
  );
}
