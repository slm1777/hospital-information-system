import Link from "next/link";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { logAction } from "@/lib/audit";
import { canAccessModule } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { buildJourney } from "@/lib/workflows/journey";
import { outpatientSteps } from "@/lib/workflows/outpatient";
import { JourneyTimeline } from "../../timeline";

export default function VisitJourneyPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <VisitJourney params={params} />
    </Suspense>
  );
}

async function VisitJourney({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (!canAccessModule(user.role, "appointments")) {
    redirect("/access-denied");
  }
  const { id } = await params;
  const appointment = await prisma.appointment.findUnique({
    where: { id },
    include: {
      patient: { select: { id: true, fullName: true, mrn: true } },
      doctor: { select: { name: true } },
      department: { select: { name: true } },
    },
  });
  if (!appointment) {
    notFound();
  }
  const events = await prisma.workflowEvent.findMany({
    where: {
      workflow: "outpatient",
      OR: [{ subjectId: appointment.id }, { subjectId: appointment.patientId, toStatus: "registered" }],
    },
    include: { user: { select: { name: true } } },
    orderBy: { at: "asc" },
  });
  const done = new Set(events.map((event) => event.toStatus));
  const stopped = events.find((event) => event.toStatus === "cancelled" || event.toStatus === "no_show");
  const skip = done.has("billing") && !done.has("orders") ? ["orders", "results"] : [];
  const nodes = buildJourney(
    outpatientSteps,
    events.map((event) => ({ toStatus: event.toStatus, at: event.at, userName: event.user.name })),
    skip,
    Boolean(stopped),
  );
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "WorkflowEvent",
    entityId: appointment.id,
    details: { workflow: "outpatient" },
  });
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div>
        <p className="text-sm font-medium text-blue-800">{appointment.patient.mrn}</p>
        <h1 className="text-2xl font-semibold text-blue-950">Patient journey</h1>
        <p className="text-sm text-slate-600">
          {appointment.patient.fullName} · {appointment.department.name} · {appointment.doctor.name}
        </p>
      </div>
      <JourneyTimeline nodes={nodes} />
      {stopped ? (
        <p className="text-sm text-slate-700">
          Stopped at {stopped.toStatus === "no_show" ? "no-show" : "cancelled"} · {stopped.user.name}
        </p>
      ) : null}
      <Link href={`/patients/${appointment.patient.id}?tab=appointments`} className="text-sm font-medium text-blue-800">
        Back to appointments
      </Link>
    </main>
  );
}
