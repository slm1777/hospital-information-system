import { logAction } from "@/lib/audit";
import { requireChartAccess } from "@/lib/break-glass";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { loadChart } from "../../../../emr/fhir/chart";
import { consentBlocked, fhirResponse, outcome } from "../../../../emr/fhir/http";
import { summaryBundle } from "../../../../emr/fhir/resources";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireModule("emr");
  const { id } = await context.params;
  const exists = await prisma.patient.findUnique({ where: { id }, select: { id: true } });
  if (!exists) {
    return outcome(404, "This patient was not found.");
  }
  await requireChartAccess(user, exists.id, `/patients/${exists.id}/ehr/export`);
  const chart = await loadChart(id);
  if (!chart) {
    return outcome(404, "This patient was not found.");
  }
  if (!chart.sharingConsent) {
    await logAction({
      userId: user.id,
      patientId: chart.id,
      action: "VIEW",
      entity: "FhirBundle",
      entityId: chart.id,
      details: { scope: "export", consent: false },
    });
    return outcome(403, consentBlocked);
  }
  await logAction({
    userId: user.id,
    patientId: chart.id,
    action: "VIEW",
    entity: "FhirBundle",
    entityId: chart.id,
    details: { scope: "export" },
  });
  const bundle = summaryBundle(chart, new URL(request.url).origin);
  return new Response(JSON.stringify(bundle), {
    headers: {
      "content-type": "application/fhir+json; charset=utf-8",
      "content-disposition": `attachment; filename="${chart.mrn}-summary.json"`,
    },
  });
}

export function POST() {
  return fhirResponse({ resourceType: "OperationOutcome", issue: [{ severity: "error", code: "processing", diagnostics: "Export is a download." }] }, 405);
}
