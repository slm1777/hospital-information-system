import Link from "next/link";
import { logAction } from "@/lib/audit";
import { canAccessModule, type AppRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { modalityLabels } from "./labels";
import { formatWhen } from "./time";

export async function DeliveredImagingReports({
  patientId,
  viewerId,
  role,
}: {
  patientId: string;
  viewerId: string;
  role: AppRole;
}) {
  const reports = await prisma.radiologyReport.findMany({
    where: { state: "FINAL", study: { order: { patientId } } },
    orderBy: { signedAt: "desc" },
    include: {
      signedBy: { select: { name: true } },
      study: {
        include: {
          pacsStudy: { select: { imageCount: true } },
          order: { include: { radiologyExam: { select: { name: true, modality: true } } } },
        },
      },
    },
  });
  await logAction({
    userId: viewerId,
    action: "VIEW",
    entity: "RadiologyReport",
    entityId: patientId,
    details: { scope: "delivered" },
  });
  if (reports.length === 0) {
    return <p className="text-sm text-slate-600">No signed radiology reports.</p>;
  }
  const canOpenPdf = canAccessModule(role, "radiology");

  return (
    <div className="flex flex-col gap-4">
      {reports.map((report) => {
        const exam = report.study.order.radiologyExam;
        return (
          <article key={report.id} className="flex flex-col gap-2 border-t border-blue-50 pt-3 text-sm first:border-t-0 first:pt-0">
            <h4 className="font-semibold text-blue-950">
              {exam ? `${modalityLabels[exam.modality]} ${exam.name}` : "Radiology report"}
            </h4>
            <p className="text-slate-600">
              Signed {report.signedAt ? formatWhen(report.signedAt) : ""}
              {report.signedBy ? ` by ${report.signedBy.name}` : ""}
            </p>
            <p>
              <span className="font-medium">Technique. </span>
              {report.technique}
            </p>
            <p>
              <span className="font-medium">Findings. </span>
              {report.findings}
            </p>
            <p>
              <span className="font-medium">Impression. </span>
              {report.impression}
            </p>
            {canOpenPdf ? (
              <Link href={`/radiology/reports/${report.id}/pdf`} className="font-medium text-blue-800">
                Open PDF
              </Link>
            ) : null}
            {canAccessModule(role, "pacs") && (report.study.pacsStudy?.imageCount ?? 0) > 0 ? (
              <Link href={`/pacs/exams/${report.study.id}`} className="font-medium text-blue-800">
                View images
              </Link>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}
