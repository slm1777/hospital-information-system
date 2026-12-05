import { Suspense } from "react";
import { redirect } from "next/navigation";
import { canEditPatients } from "@/lib/permissions";
import { requireModule } from "@/lib/session";
import { registerPatient } from "../actions";
import { PatientForm } from "../patient-form";

export default function RegisterPatientPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <RegisterPatientForm />
    </Suspense>
  );
}

async function RegisterPatientForm() {
  const user = await requireModule("patients");
  if (!canEditPatients(user.role)) {
    redirect("/access-denied");
  }

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-10">
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">Register patient</h1>
        <p className="text-sm text-slate-600">
          The medical record number is assigned when the record is saved.
        </p>
      </div>
      <PatientForm action={registerPatient} submitLabel="Register patient" />
    </main>
  );
}
