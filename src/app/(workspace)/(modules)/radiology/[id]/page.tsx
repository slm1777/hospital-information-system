import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { canOperateRadiology, canSignReport } from "../access";
import { emailReportAction, markArrivedAction, markScannedAction, signReportAction } from "../actions";
import { ReportForm, ScheduleForm } from "../forms";
import { modalityLabels, sexLabels, stepLabels } from "../labels";
import { formatDateOnly, formatWhen } from "../time";

export default function RadiologyStudyPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Study params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Study({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await requireModule("radiology");
  const { id } = await params;
  const error = (await searchParams).error;
  const order = await prisma.order.findFirst({
    where: { id, type: "RADIOLOGY" },
    include: {
      patient: true,
      radiologyExam: { include: { template: true } },
      orderedBy: { select: { name: true } },
      radiologyStudy: {
        include: {
          room: true,
          scheduledBy: { select: { name: true } },
          report: { include: { authoredBy: { select: { name: true } }, signedBy: { select: { name: true } } } },
          pacsStudy: { select: { imageCount: true } },
        },
      },
    },
  });
  if (!order || !order.radiologyExam) {
    notFound();
  }
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "Order",
    entityId: order.id,
    details: { patientId: order.patientId, scope: "radiology" },
  });
  const study = order.radiologyStudy;
  const step = study?.status ?? "ORDERED";
  const rooms = await prisma.modalityRoom.findMany({
    where: { modality: order.radiologyExam.modality },
    orderBy: { name: "asc" },
  });
  const template = order.radiologyExam.template;
  const report = study?.report;
  const showDraft = Boolean(report && report.state === "DRAFT" && canOperateRadiology(user.role));
  const showFinal = report?.state === "FINAL";
  const timeline = [
    { label: "Ordered", at: order.orderedAt },
    { label: "Scheduled", at: study?.scheduledAt },
    { label: "Arrived", at: study?.arrivedAt },
    { label: "Scanned", at: study?.scannedAt },
    { label: "Reported", at: study?.reportedAt },
    { label: "Delivered", at: study?.deliveredAt },
  ];

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <Link href="/radiology" className="text-sm text-blue-800">
        Back to the status board
      </Link>
      <div>
        <p className="text-sm font-medium text-blue-800">{stepLabels[step]}</p>
        <h1 className="text-2xl font-semibold text-blue-950">
          {modalityLabels[order.radiologyExam.modality]} {order.radiologyExam.name}
        </h1>
        <p className="text-sm text-slate-600">
          {order.priority} · ordered {formatWhen(order.orderedAt)} by {order.orderedBy.name}
        </p>
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <section className="rounded-lg border border-blue-100 bg-white p-4 text-sm">
        <h2 className="mb-2 font-semibold text-blue-950">Patient record</h2>
        <p className="font-medium">{order.patient.fullName}</p>
        <p>
          {order.patient.mrn} · {sexLabels[order.patient.sex]} · born {formatDateOnly(order.patient.dateOfBirth)}
        </p>
        <Link href={`/patients/${order.patient.id}`} className="mt-2 inline-block font-medium text-blue-800">
          Open the master patient index
        </Link>
      </section>

      <section className="rounded-lg border border-blue-100 bg-white p-4 text-sm">
        <h2 className="mb-2 font-semibold text-blue-950">Workflow</h2>
        <ol className="grid gap-2 sm:grid-cols-3">
          {timeline.map((item) => (
            <li key={item.label}>
              <p className="font-medium text-blue-950">{item.label}</p>
              <p className="text-slate-600">{item.at ? formatWhen(item.at) : "—"}</p>
            </li>
          ))}
        </ol>
        {study?.scheduledStart && study.room ? (
          <p className="mt-3">
            {study.room.name} · {study.room.location} · {formatWhen(study.scheduledStart)}
            {study.scheduledEnd ? `–${formatWhen(study.scheduledEnd).slice(11)}` : ""}
            {study.scheduledBy ? ` · booked by ${study.scheduledBy.name}` : ""}
          </p>
        ) : null}
      </section>

      {order.status === "CANCELLED" ? <p className="text-sm text-slate-600">This order was cancelled.</p> : null}

      {canOperateRadiology(user.role) && step === "ORDERED" && order.status === "ORDERED" ? (
        <section className="rounded-lg border border-blue-100 bg-white p-4">
          <h2 className="mb-3 font-semibold text-blue-950">Schedule</h2>
          <ScheduleForm
            orderId={order.id}
            rooms={rooms.map((room) => ({ id: room.id, label: `${room.name} · ${room.location} · ${room.slotMinutes} min` }))}
          />
        </section>
      ) : null}

      {canOperateRadiology(user.role) && step === "SCHEDULED" ? (
        <form action={markArrivedAction}>
          <input type="hidden" name="orderId" value={order.id} />
          <button type="submit" className="rounded-lg bg-blue-700 px-3 py-2 text-sm font-medium text-white">
            Mark arrived
          </button>
        </form>
      ) : null}

      {canOperateRadiology(user.role) && step === "ARRIVED" ? (
        <form action={markScannedAction}>
          <input type="hidden" name="orderId" value={order.id} />
          <button type="submit" className="rounded-lg bg-blue-700 px-3 py-2 text-sm font-medium text-white">
            Mark scanned
          </button>
        </form>
      ) : null}

      {study?.pacsKey ? (
        <section className="rounded-lg border border-blue-100 bg-white p-4 text-sm">
          <h2 className="mb-2 font-semibold text-blue-950">Images</h2>
          <p>
            Study key {study.pacsKey}.
            {study.pacsStudy ? ` ${study.pacsStudy.imageCount} image${study.pacsStudy.imageCount === 1 ? "" : "s"} stored.` : " No images stored yet."}
          </p>
          <Link href={`/pacs/exams/${study.id}`} className="mt-2 inline-block font-medium text-blue-800">
            View images
          </Link>
        </section>
      ) : null}

      {canOperateRadiology(user.role) && (step === "SCANNED" || showDraft) ? (
        <section className="rounded-lg border border-blue-100 bg-white p-4">
          <h2 className="mb-1 font-semibold text-blue-950">Report</h2>
          <p className="mb-3 text-sm text-slate-600">The exam template fills the draft. Edit it before saving.</p>
          <ReportForm
            orderId={order.id}
            technique={report?.technique || template?.technique || ""}
            findings={report?.findings || template?.findings || ""}
            impression={report?.impression || template?.impression || ""}
          />
        </section>
      ) : null}

      {showDraft && canSignReport(user.role) ? (
        <form action={signReportAction}>
          <input type="hidden" name="orderId" value={order.id} />
          <button type="submit" className="rounded-lg bg-blue-700 px-3 py-2 text-sm font-medium text-white">
            Sign report
          </button>
        </form>
      ) : null}

      {showFinal && report ? (
        <section className="rounded-lg border border-blue-100 bg-white p-4 text-sm">
          <h2 className="mb-2 font-semibold text-blue-950">Signed report</h2>
          <p>
            <span className="font-medium">Technique. </span>
            {report.technique}
          </p>
          <p className="mt-2">
            <span className="font-medium">Findings. </span>
            {report.findings}
          </p>
          <p className="mt-2">
            <span className="font-medium">Impression. </span>
            {report.impression}
          </p>
          <p className="mt-2 text-slate-600">
            Signed {report.signedAt ? formatWhen(report.signedAt) : ""}
            {report.signedBy ? ` by ${report.signedBy.name}` : ""}
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <Link href={`/radiology/reports/${report.id}/pdf`} className="font-medium text-blue-800">
              Open PDF
            </Link>
            {study?.pacsKey ? (
              <Link href={`/pacs/exams/${study.id}`} className="font-medium text-blue-800">
                View images
              </Link>
            ) : null}
            {canOperateRadiology(user.role) && !report.emailedAt ? (
              <form action={emailReportAction}>
                <input type="hidden" name="orderId" value={order.id} />
                <button type="submit" className="font-medium text-blue-800">
                  Email report
                </button>
              </form>
            ) : null}
            {report.emailedAt ? <p>Email logged {formatWhen(report.emailedAt)}.</p> : null}
          </div>
        </section>
      ) : null}

      {!canOperateRadiology(user.role) && step !== "DELIVERED" ? (
        <p className="text-sm text-slate-600">The current step is {stepLabels[step]}. A radiologist advances the exam.</p>
      ) : null}
    </main>
  );
}
