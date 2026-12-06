"use server";

import { redirect } from "next/navigation";
import { logAction } from "@/lib/audit";
import { isKnownRule } from "@/lib/cdss/rules";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { canManageCdss } from "./access";

export async function setRuleEnabledAction(formData: FormData) {
  const user = await requireModule("cdss");
  if (!canManageCdss(user.role)) {
    redirect("/access-denied");
  }
  const ruleId = String(formData.get("ruleId") ?? "");
  const enabled = String(formData.get("enabled") ?? "");
  if (!isKnownRule(ruleId) || (enabled !== "true" && enabled !== "false")) {
    redirect("/cdss");
  }
  const on = enabled === "true";
  await prisma.cdssRuleSetting.upsert({
    where: { ruleId },
    update: { enabled: on },
    create: { ruleId, enabled: on },
  });
  await logAction({
    userId: user.id,
    action: "UPDATE",
    entity: "CdssRule",
    entityId: ruleId,
    details: { enabled: on },
  });
  redirect("/cdss");
}
