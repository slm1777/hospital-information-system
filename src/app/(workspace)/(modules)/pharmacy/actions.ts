"use server";

import { redirect } from "next/navigation";
import type { CdssAlertView } from "@/lib/cdss/types";
import { requireModule } from "@/lib/session";
import { canDispense, canRecordAdministration } from "./access";
import { dispenseOrder, recordDose, rejectOrder, verifyOrder } from "./records";

export type VerifyState = { error?: string; alerts?: CdssAlertView[] };

function readOverrides(formData: FormData) {
  const keys = formData.getAll("overrideKey").map(String);
  const reasons = formData.getAll("overrideReason").map(String);
  return keys.map((key, index) => ({ key, reason: reasons[index] ?? "" }));
}

export async function verifyOrderAction(_previous: VerifyState, formData: FormData): Promise<VerifyState> {
  const user = await requireModule("pharmacy");
  if (!canDispense(user.role)) {
    redirect("/access-denied");
  }
  const orderId = String(formData.get("orderId") ?? "");
  const result = await verifyOrder(user, { orderId, overrides: readOverrides(formData) });
  if ("alerts" in result) {
    return { alerts: result.alerts, error: result.error };
  }
  if ("error" in result) {
    return { error: result.error };
  }
  redirect(`/pharmacy/${orderId}`);
}

export async function rejectOrderAction(_previous: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const user = await requireModule("pharmacy");
  if (!canDispense(user.role)) {
    redirect("/access-denied");
  }
  const orderId = String(formData.get("orderId") ?? "");
  const result = await rejectOrder(user, { orderId, reason: String(formData.get("reason") ?? "") });
  if ("error" in result) {
    return result;
  }
  redirect(`/pharmacy/${orderId}`);
}

export async function dispenseOrderAction(_previous: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const user = await requireModule("pharmacy");
  if (!canDispense(user.role)) {
    redirect("/access-denied");
  }
  const orderId = String(formData.get("orderId") ?? "");
  const result = await dispenseOrder(user, { orderId, quantity: String(formData.get("quantity") ?? "") });
  if ("error" in result) {
    return result;
  }
  redirect(`/pharmacy/${orderId}`);
}

export async function recordDoseAction(formData: FormData) {
  const user = await requireModule("pharmacy");
  if (!canRecordAdministration(user.role)) {
    redirect("/access-denied");
  }
  const admissionId = String(formData.get("admissionId") ?? "");
  const result = await recordDose(user, {
    doseId: String(formData.get("doseId") ?? ""),
    givenAt: String(formData.get("givenAt") ?? ""),
  });
  const target = `/pharmacy/mar/${admissionId}`;
  if ("error" in result) {
    redirect(`${target}?error=${encodeURIComponent(result.error ?? "The dose could not be recorded.")}`);
  }
  redirect(target);
}
