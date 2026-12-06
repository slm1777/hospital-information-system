import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { chartReturnPath, doctorMayOpen } from "@/lib/break-glass";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";

const fieldClassName =
  "min-h-24 w-full rounded-lg border border-blue-100 bg-white px-3 py-2 text-sm outline-none focus-visible:border-blue-500 focus-visible:ring-3 focus-visible:ring-blue-200";

export default function BreakGlassPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <BreakGlassForm params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function BreakGlassForm({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const user = await requireModule("patients");
  const { id } = await params;
  const query = await searchParams;
  const patient = await prisma.patient.findUnique({
    where: { id },
    select: { id: true, mrn: true, fullName: true },
  });
  if (!patient) {
    notFound();
  }
  const next = chartReturnPath(patient.id, query.next ?? null);
  if (user.role !== "DOCTOR" || (await doctorMayOpen(user.id, patient.id))) {
    redirect(next);
  }

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-4 px-6 py-10">
      <p className="text-sm font-medium text-amber-800">Break the glass</p>
      <h1 className="text-2xl font-semibold text-blue-950">{patient.fullName}</h1>
      <p className="text-sm text-slate-600">
        {patient.mrn} is not a patient under your care. Enter why you need to open this chart. The reason is stored and shown on the audit log.
      </p>
      {query.error === "reason" ? (
        <p className="text-sm text-red-700">Enter a reason of 10 to 500 characters.</p>
      ) : null}
      <form action={`/patients/${patient.id}/break-glass/grant`} method="post" className="flex flex-col gap-3">
        <input type="hidden" name="next" value={next} />
        <label className="flex flex-col gap-1.5 text-sm">
          Reason
          <textarea className={fieldClassName} name="reason" required minLength={10} maxLength={500} />
        </label>
        <button type="submit" className="h-9 rounded-lg bg-blue-800 px-3 text-sm font-medium text-white">
          Open the chart
        </button>
      </form>
    </main>
  );
}
