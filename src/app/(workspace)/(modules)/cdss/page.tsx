import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { severityLabels, triggerLabels } from "@/lib/cdss/labels";
import { cdssRules } from "@/lib/cdss/rules";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { canManageCdss } from "./access";
import { setRuleEnabledAction } from "./actions";

export default function CdssPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <CdssRules />
    </Suspense>
  );
}

async function CdssRules() {
  const user = await requireModule("cdss");
  const [settings, counts] = await Promise.all([
    prisma.cdssRuleSetting.findMany(),
    prisma.cdssOverride.groupBy({ by: ["ruleId"], _count: { _all: true } }),
  ]);
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "CdssRule",
    entityId: "list",
  });
  const manage = canManageCdss(user.role);

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">Clinical decision support</h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-600">
          Each rule runs on a medication order, a released lab result, vital signs, opening a chart, or a diagnosis.
          A warning or critical alert at the moment of ordering waits for a reason, and that override is logged.
        </p>
      </div>
      <div className="overflow-x-auto rounded-lg border border-blue-100 bg-white">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-blue-50 text-blue-950">
            <tr>
              {["Rule", "Trigger", "Severity", "What it checks", "Suggested action", "Overrides", "Status"].map((header) => (
                <th key={header} className="px-3 py-2 font-medium">
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {cdssRules.map((rule) => {
              const setting = settings.find((item) => item.ruleId === rule.id);
              const enabled = setting ? setting.enabled : true;
              const overrides = counts.find((item) => item.ruleId === rule.id)?._count._all ?? 0;
              return (
                <tr key={rule.id} className="border-t border-blue-50 align-top">
                  <td className="px-3 py-2 font-medium text-blue-950">{rule.name}</td>
                  <td className="px-3 py-2">{triggerLabels[rule.trigger]}</td>
                  <td className="px-3 py-2">{severityLabels[rule.severity]}</td>
                  <td className="px-3 py-2">{rule.message}</td>
                  <td className="px-3 py-2">{rule.suggestedAction}</td>
                  <td className="px-3 py-2">{overrides}</td>
                  <td className="px-3 py-2">
                    <p>{enabled ? "On" : "Off"}</p>
                    {manage ? (
                      <form action={setRuleEnabledAction} className="mt-2">
                        <input type="hidden" name="ruleId" value={rule.id} />
                        <input type="hidden" name="enabled" value={enabled ? "false" : "true"} />
                        <button type="submit" className="font-medium text-blue-800">
                          {enabled ? "Turn off" : "Turn on"}
                        </button>
                      </form>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </main>
  );
}
