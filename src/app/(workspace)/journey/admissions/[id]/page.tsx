import Link from "next/link";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { logAction } from "@/lib/audit";
import { canAccessModule } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { buildJourney } from "@/lib/workflows/journey";
import { inpatientSteps } from "@/lib/workflows/inpatient";
import { JourneyTimeline } from "../../timeline";

export default function StayJourneyPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <StayJourney params={params} />
    </Suspense>
  );
}

async function StayJourney({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (!canAccessModule(user.role, "admissions")) {
    redirect("/access-denied");
  }
  const { id } = await params;
  const admission = await prisma.admission.findUnique({
    where: { id },
    include: {
      patient: { select: { id: true, fullName: true, mrn: true } },
      doctor: { select: { name: true } },
    },
  });
  if (!admission) {
    notFound();
  }
  const [events, medicationOrders] = await Promise.all([
    prisma.workflowEvent.findMany({
      where: { workflow: "inpatient", subjectId: admission.id },
      include: { user: { select: { name: true } } },
      orderBy: { at: "asc" },
    }),
    prisma.order.count({
      where: { encounterId: admission.encounterId, type: "MEDICATION", status: { not: "CANCELLED" } },
    }),
  ]);
  const done = new Set(events.map((event) => event.toStatus));
  const finished = done.has("summary") || done.has("discharged");
  const skip = [...(finished && !done.has("orders") ? ["orders"] : []), ...(medicationOrders === 0 ? ["mar"] : [])];
  const nodes = buildJourney(
    inpatientSteps,
    events.map((event) => ({ toStatus: event.toStatus, at: event.at, userName: event.user.name })),
    skip,
  );
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "WorkflowEvent",
    entityId: admission.id,
    details: { workflow: "inpatient" },
  });
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div>
        <p className="text-sm font-medium text-blue-800">{admission.patient.mrn}</p>
        <h1 className="text-2xl font-semibold text-blue-950">Patient journey</h1>
        <p className="text-sm text-slate-600">
          {admission.patient.fullName} · {admission.doctor.name}
        </p>
      </div>
      <JourneyTimeline nodes={nodes} />
      <Link href={`/admissions/${admission.id}`} className="text-sm font-medium text-blue-800">
        Back to the admission
      </Link>
    </main>
  );
}
