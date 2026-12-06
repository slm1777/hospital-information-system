"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { canMaintainChart } from "../access";
import { readImport, storeImport } from "./import";
import type { ImportState } from "./state";

export async function importBundleAction(_previous: ImportState, formData: FormData): Promise<ImportState> {
  const user = await requireModule("emr");
  if (!canMaintainChart(user.role)) {
    redirect("/access-denied");
  }
  const patientId = String(formData.get("patientId") ?? "");
  const patient = await prisma.patient.findUnique({
    where: { id: patientId },
    select: { id: true, mrn: true, nationalId: true },
  });
  if (!patient) {
    return { error: "This patient no longer exists." };
  }
  const facilityName = String(formData.get("facilityName") ?? "");
  const file = formData.get("bundle");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose a FHIR bundle file." };
  }
  const parsed = await readImport(await file.text(), patient, facilityName);
  if ("error" in parsed) {
    return { error: parsed.error };
  }
  const rows = parsed.rows.map((row) => ({
    resourceType: row.resourceType,
    externalId: row.externalId,
    summary: row.summary,
    date: row.occurredAt ? row.occurredAt.toISOString().slice(0, 10) : "",
    stored: row.stored,
  }));
  if (formData.get("intent") !== "save") {
    return { rows };
  }
  const result = await storeImport(patient.id, parsed.facilityName, parsed.rows);
  if (result.saved > 0) {
    await logAction({
      userId: user.id,
      action: "CREATE",
      entity: "ExternalRecord",
      entityId: patient.id,
      details: { facilityName: parsed.facilityName, saved: result.saved, skipped: result.skipped },
    });
  }
  revalidatePath(`/patients/${patient.id}`);
  return { rows, saved: result.saved, skipped: result.skipped };
}
