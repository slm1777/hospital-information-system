"use server";

import { redirect } from "next/navigation";
import { requireModule } from "@/lib/session";
import { canAdmit, canDischarge, canReleaseBed, canTransfer } from "./access";
import { admitPatient, dischargeAdmission, setBedStatus, transferAdmission } from "./records";

function back(path: string, error?: string): never {
  const target = error ? `${path}${path.includes("?") ? "&" : "?"}error=${encodeURIComponent(error)}` : path;
  redirect(target);
}

function admissionPath(value: FormData) {
  const admissionId = String(value.get("admissionId") ?? "");
  return { admissionId, path: `/admissions/${admissionId}` };
}

export async function admitAction(_previous: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const user = await requireModule("admissions");
  if (!canAdmit(user.role)) {
    redirect("/access-denied");
  }
  const result = await admitPatient(user, {
    patientId: String(formData.get("patientId") ?? ""),
    doctorId: String(formData.get("doctorId") ?? ""),
    bedId: String(formData.get("bedId") ?? ""),
    diagnosis: String(formData.get("diagnosis") ?? ""),
  });
  if ("error" in result) {
    return result;
  }
  redirect(`/admissions/${result.admissionId}`);
}

export async function transferAction(formData: FormData) {
  const user = await requireModule("admissions");
  if (!canTransfer(user.role)) {
    redirect("/access-denied");
  }
  const { admissionId, path } = admissionPath(formData);
  const result = await transferAdmission(user, {
    admissionId,
    bedId: String(formData.get("bedId") ?? ""),
  });
  back(path, "error" in result ? result.error : undefined);
}

export async function dischargeAction(
  _previous: { error?: string },
  formData: FormData,
): Promise<{ error?: string }> {
  const user = await requireModule("admissions");
  if (!canDischarge(user.role)) {
    redirect("/access-denied");
  }
  const admissionId = String(formData.get("admissionId") ?? "");
  const result = await dischargeAdmission(user, {
    admissionId,
    dischargeDiagnosis: String(formData.get("dischargeDiagnosis") ?? ""),
    treatmentGiven: String(formData.get("treatmentGiven") ?? ""),
    dischargeMedications: String(formData.get("dischargeMedications") ?? ""),
    followUp: String(formData.get("followUp") ?? ""),
  });
  if ("error" in result) {
    return result;
  }
  const warning = result.warning ? `?warning=${encodeURIComponent(result.warning)}` : "";
  redirect(`/admissions/${admissionId}${warning}`);
}

export async function releaseBedAction(formData: FormData) {
  const user = await requireModule("admissions");
  if (!canReleaseBed(user.role)) {
    redirect("/access-denied");
  }
  const result = await setBedStatus(user, {
    bedId: String(formData.get("bedId") ?? ""),
    status: "AVAILABLE",
  });
  back("/admissions/board", "error" in result ? result.error : undefined);
}

export async function maintenanceBedAction(formData: FormData) {
  const user = await requireModule("admissions");
  if (!canReleaseBed(user.role)) {
    redirect("/access-denied");
  }
  const result = await setBedStatus(user, {
    bedId: String(formData.get("bedId") ?? ""),
    status: "MAINTENANCE",
  });
  back("/admissions/board", "error" in result ? result.error : undefined);
}
