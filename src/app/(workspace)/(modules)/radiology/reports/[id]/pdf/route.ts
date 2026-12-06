import { logAction } from "@/lib/audit";
import { requireChartAccess } from "@/lib/break-glass";
import { hospitalName } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { modalityLabels, sexLabels } from "../../../labels";
import { buildReportPdf } from "../../../pdf";
import { formatDateOnly, formatWhen } from "../../../time";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireModule("radiology");
  const { id } = await context.params;
  const report = await prisma.radiologyReport.findUnique({
    where: { id },
    include: {
      signedBy: { select: { name: true } },
      study: {
        include: {
          order: {
            include: {
              patient: true,
              radiologyExam: true,
            },
          },
        },
      },
    },
  });
  if (!report || report.state !== "FINAL" || !report.study.order.radiologyExam) {
    return new Response("This report is not signed.", { status: 404 });
  }
  const order = report.study.order;
  const exam = order.radiologyExam;
  if (!exam) {
    return new Response("This report is not signed.", { status: 404 });
  }
  await requireChartAccess(user, order.patientId, `/radiology/reports/${report.id}/pdf`);
  await logAction({
    userId: user.id,
    patientId: order.patientId,
    action: "VIEW",
    entity: "RadiologyReport",
    entityId: report.id,
    details: { orderId: order.id, scope: "pdf" },
  });
  const pdf = buildReportPdf([
    { text: hospitalName },
    { heading: "Radiology report", text: `${modalityLabels[exam.modality]} ${exam.name}` },
    {
      heading: "Patient",
      text: `${order.patient.fullName}, ${order.patient.mrn}, ${sexLabels[order.patient.sex]}, born ${formatDateOnly(order.patient.dateOfBirth)}`,
    },
    { heading: "Technique", text: report.technique },
    { heading: "Findings", text: report.findings },
    { heading: "Impression", text: report.impression },
    {
      heading: "Signature",
      text: `Signed ${report.signedAt ? formatWhen(report.signedAt) : ""} by ${report.signedBy?.name ?? "Radiologist"}.`,
    },
  ]);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="radiology-${order.patient.mrn}.pdf"`,
    },
  });
}
