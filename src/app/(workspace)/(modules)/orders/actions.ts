"use server";

import { redirect } from "next/navigation";
import type { CdssAlertView } from "@/lib/cdss/types";
import { requireModule } from "@/lib/session";
import { canPlaceOrder } from "./access";
import { cancelOrder, placeOrder } from "./records";

export type OrderFormState = { error?: string; alerts?: CdssAlertView[] };

function safeReturn(value: string) {
  if (value.startsWith("/orders") || value.startsWith("/patients/")) {
    return value;
  }
  return "/orders";
}

function readOverrides(formData: FormData) {
  const keys = formData.getAll("overrideKey").map(String);
  const reasons = formData.getAll("overrideReason").map(String);
  return keys.map((key, index) => ({ key, reason: reasons[index] ?? "" }));
}

export async function placeOrderAction(
  _previous: OrderFormState,
  formData: FormData,
): Promise<OrderFormState> {
  const user = await requireModule("orders");
  if (!canPlaceOrder(user.role)) {
    redirect("/access-denied");
  }
  const patientId = String(formData.get("patientId") ?? "");
  const encounterId = String(formData.get("encounterId") ?? "");
  const result = await placeOrder(user, {
    patientId,
    encounterId,
    type: String(formData.get("type") ?? ""),
    priority: String(formData.get("priority") ?? ""),
    clinicalNotes: String(formData.get("clinicalNotes") ?? ""),
    labTestId: String(formData.get("labTestId") ?? ""),
    radiologyExamId: String(formData.get("radiologyExamId") ?? ""),
    medicationName: String(formData.get("medicationName") ?? ""),
    dose: String(formData.get("dose") ?? ""),
    route: String(formData.get("route") ?? ""),
    frequency: String(formData.get("frequency") ?? ""),
    formularyDrugId: String(formData.get("formularyDrugId") ?? ""),
    overrides: readOverrides(formData),
  });
  if ("alerts" in result) {
    return { alerts: result.alerts, error: result.error };
  }
  if ("error" in result) {
    return { error: result.error };
  }
  redirect(`/patients/${patientId}/emr/encounters/${encounterId}`);
}

export async function cancelOrderAction(formData: FormData) {
  const user = await requireModule("orders");
  if (!canPlaceOrder(user.role)) {
    redirect("/access-denied");
  }
  const result = await cancelOrder(user, String(formData.get("orderId") ?? ""));
  const target = safeReturn(String(formData.get("returnTo") ?? "/orders"));
  if ("error" in result) {
    const joiner = target.includes("?") ? "&" : "?";
    redirect(`${target}${joiner}error=${encodeURIComponent(result.error ?? "This order could not be cancelled.")}`);
  }
  redirect(target);
}
