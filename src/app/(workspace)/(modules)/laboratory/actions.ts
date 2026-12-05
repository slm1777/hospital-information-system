"use server";

import { redirect } from "next/navigation";
import { requireModule } from "@/lib/session";
import { canCollectSpecimen, canEnterResult, canVerifyResult } from "./access";
import { collectSpecimen, saveResult, verifyResult } from "./records";

function orderPath(orderId: string) {
  return `/laboratory/${orderId}`;
}

export async function collectSpecimenAction(formData: FormData) {
  const user = await requireModule("laboratory");
  if (!canCollectSpecimen(user.role)) {
    redirect("/access-denied");
  }
  const orderId = String(formData.get("orderId") ?? "");
  const result = await collectSpecimen(user, orderId);
  if ("error" in result) {
    redirect(`${orderPath(orderId)}?error=${encodeURIComponent(result.error ?? "The specimen was not collected.")}`);
  }
  redirect(`/laboratory/specimens/${result.specimenId}/label`);
}

export async function saveResultAction(
  _previous: { error?: string },
  formData: FormData,
): Promise<{ error?: string }> {
  const user = await requireModule("laboratory");
  if (!canEnterResult(user.role)) {
    redirect("/access-denied");
  }
  const orderId = String(formData.get("orderId") ?? "");
  const result = await saveResult(user, {
    orderId,
    value: String(formData.get("value") ?? ""),
    unit: String(formData.get("unit") ?? ""),
    comment: String(formData.get("comment") ?? ""),
  });
  if ("error" in result) {
    return result;
  }
  redirect(orderPath(orderId));
}

export async function verifyResultAction(formData: FormData) {
  const user = await requireModule("laboratory");
  if (!canVerifyResult(user.role)) {
    redirect("/access-denied");
  }
  const orderId = String(formData.get("orderId") ?? "");
  const result = await verifyResult(user, orderId);
  if ("error" in result) {
    redirect(`${orderPath(orderId)}?error=${encodeURIComponent(result.error ?? "The result was not released.")}`);
  }
  redirect(orderPath(orderId));
}
