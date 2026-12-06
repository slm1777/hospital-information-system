import { logAction } from "@/lib/audit";
import { severityLabels } from "@/lib/cdss/labels";
import { evaluatePatient } from "@/lib/cdss/facts";
import type { CdssAlertView, CdssTrigger } from "@/lib/cdss/types";
import { AlertNotice } from "./popup";

const tone: Record<CdssAlertView["severity"], string> = {
  critical: "border-red-300 bg-red-50",
  warning: "border-amber-300 bg-amber-50",
  info: "border-blue-200 bg-blue-50",
};

export async function DecisionSupport({
  patientId,
  viewerId,
  encounterId,
  focusCodes,
  announceEws,
}: {
  patientId: string;
  viewerId: string;
  encounterId?: string;
  focusCodes?: string[];
  announceEws?: boolean;
}) {
  const triggers: CdssTrigger[] = ["chart_open", "lab_result", "vitals"];
  if (focusCodes) {
    triggers.push("diagnosis");
  }
  const alerts = await evaluatePatient(patientId, triggers, {
    vitalsEncounterId: encounterId,
    focusCodes,
  });
  if (alerts.length === 0) {
    return null;
  }
  await logAction({
    userId: viewerId,
    action: "VIEW",
    entity: "CdssAlert",
    entityId: patientId,
    details: { rules: [...new Set(alerts.map((alert) => alert.ruleId))] },
  });
  const ews = announceEws ? alerts.find((alert) => alert.ruleId === "early-warning") : undefined;

  return (
    <section className="rounded-lg border border-blue-100 bg-white p-4">
      <h2 className="mb-3 text-lg font-semibold text-blue-950">Decision support</h2>
      {ews ? <AlertNotice title={ews.name} message={ews.message} action={ews.suggestedAction} /> : null}
      <div className="flex flex-col gap-3">
        {alerts.map((alert) => (
          <article key={alert.key} className={`rounded-md border p-3 text-sm ${tone[alert.severity]}`}>
            <p className="font-semibold text-blue-950">
              {severityLabels[alert.severity]} · {alert.name}
            </p>
            <p className="mt-1 whitespace-pre-wrap">{alert.message}</p>
            <p className="mt-1 text-slate-700">{alert.suggestedAction}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
