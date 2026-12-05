"use server";

import { redirect } from "next/navigation";
import { requireModule } from "@/lib/session";
import { canOperateRadiology, canSignReport } from "./access";
import { logReportEmail, markArrived, markScanned, saveReport, scheduleExam, signReport } from "./records";

function studyPath(orderId: string, error?: string) {
  return error ? `/radiology/${orderId}?error=${encodeURIComponent(error)}` : `/radiology/${orderId}`;
}

export async function scheduleExamAction(
  _previous: { error?: string },
  formData: FormData,
): Promise<{ error?: string }> {
  const user = await requireModule("radiology");
  if (!canOperateRadiology(user.role)) {
    redirect("/access-denied");
  }
  const orderId = String(formData.get("orderId") ?? "");
  const result = await scheduleExam(user, {
    orderId,
    roomId: String(formData.get("roomId") ?? ""),
    start: String(formData.get("start") ?? ""),
  });
  if ("error" in result) {
    return result;
  }
  redirect(studyPath(orderId));
}

export async function saveReportAction(
  _previous: { error?: string },
  formData: FormData,
): Promise<{ error?: string }> {
  const user = await requireModule("radiology");
  if (!canOperateRadiology(user.role)) {
    redirect("/access-denied");
  }
  const orderId = String(formData.get("orderId") ?? "");
  const result = await saveReport(user, {
    orderId,
    technique: String(formData.get("technique") ?? ""),
    findings: String(formData.get("findings") ?? ""),
    impression: String(formData.get("impression") ?? ""),
  });
  if ("error" in result) {
    return result;
  }
  redirect(studyPath(orderId));
}

export async function markArrivedAction(formData: FormData) {
  const user = await requireModule("radiology");
  if (!canOperateRadiology(user.role)) {
    redirect("/access-denied");
  }
  const orderId = String(formData.get("orderId") ?? "");
  const result = await markArrived(user, orderId);
  redirect(studyPath(orderId, "error" in result ? result.error : undefined));
}

export async function markScannedAction(formData: FormData) {
  const user = await requireModule("radiology");
  if (!canOperateRadiology(user.role)) {
    redirect("/access-denied");
  }
  const orderId = String(formData.get("orderId") ?? "");
  const result = await markScanned(user, orderId);
  redirect(studyPath(orderId, "error" in result ? result.error : undefined));
}

export async function signReportAction(formData: FormData) {
  const user = await requireModule("radiology");
  if (!canSignReport(user.role)) {
    redirect("/access-denied");
  }
  const orderId = String(formData.get("orderId") ?? "");
  const result = await signReport(user, orderId);
  redirect(studyPath(orderId, "error" in result ? result.error : undefined));
}

export async function emailReportAction(formData: FormData) {
  const user = await requireModule("radiology");
  if (!canOperateRadiology(user.role)) {
    redirect("/access-denied");
  }
  const orderId = String(formData.get("orderId") ?? "");
  const result = await logReportEmail(user, orderId);
  redirect(studyPath(orderId, "error" in result ? result.error : undefined));
}
