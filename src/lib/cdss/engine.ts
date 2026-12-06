import { cdssRules } from "./rules";
import type { CdssAlertView, CdssFacts, CdssTrigger } from "./types";

export function evaluateCdss(input: {
  triggers: CdssTrigger[];
  facts: CdssFacts;
  enabled: (ruleId: string) => boolean;
}): CdssAlertView[] {
  const alerts: CdssAlertView[] = [];
  const seen = new Set<string>();
  for (const rule of cdssRules) {
    if (!input.triggers.includes(rule.trigger) || !input.enabled(rule.id)) {
      continue;
    }
    for (const hit of rule.condition(input.facts)) {
      if (seen.has(hit.key)) {
        continue;
      }
      seen.add(hit.key);
      alerts.push({
        ...hit,
        ruleId: rule.id,
        name: rule.name,
      });
    }
  }
  return alerts;
}

export function orderTriggers(type: string): CdssTrigger[] {
  const triggers: CdssTrigger[] = ["lab_result", "vitals"];
  if (type === "MEDICATION") {
    triggers.unshift("medication_order");
  }
  return triggers;
}

export function blocksOrder(alert: CdssAlertView) {
  return alert.severity === "warning" || alert.severity === "critical";
}
