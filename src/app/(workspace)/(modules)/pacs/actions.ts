"use server";

import { redirect } from "next/navigation";
import { requireModule } from "@/lib/session";
import { canStoreImages } from "./access";
import { uploadImages } from "./records";

export async function uploadImagesAction(
  _previous: { error?: string },
  formData: FormData,
): Promise<{ error?: string }> {
  const user = await requireModule("pacs");
  if (!canStoreImages(user.role)) {
    redirect("/access-denied");
  }
  const radiologyStudyId = String(formData.get("radiologyStudyId") ?? "");
  const files = formData.getAll("images").filter((item): item is File => item instanceof File);
  const result = await uploadImages(user, radiologyStudyId, files);
  if ("error" in result) {
    return result;
  }
  redirect(`/pacs/exams/${radiologyStudyId}`);
}
