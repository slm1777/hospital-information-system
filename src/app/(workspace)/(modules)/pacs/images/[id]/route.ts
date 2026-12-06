import { logAction } from "@/lib/audit";
import { requireChartAccess } from "@/lib/break-glass";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { readPacsFile } from "../../files";

const contentTypes = {
  DICOM: "application/dicom",
  JPEG: "image/jpeg",
  PNG: "image/png",
} as const;

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireModule("pacs");
  const { id } = await context.params;
  const image = await prisma.pacsImage.findUnique({
    where: { id },
    include: { series: { include: { pacsStudy: { select: { id: true, patientId: true } } } } },
  });
  if (!image) {
    return new Response("Image not found.", { status: 404 });
  }
  await requireChartAccess(user, image.series.pacsStudy.patientId, `/pacs/images/${image.id}`);
  await logAction({
    userId: user.id,
    patientId: image.series.pacsStudy.patientId,
    action: "VIEW",
    entity: "PacsImage",
    entityId: image.id,
    details: { pacsStudyId: image.series.pacsStudy.id, patientId: image.series.pacsStudy.patientId },
  });
  const bytes = await readPacsFile(image.storagePath);
  return new Response(new Uint8Array(bytes), {
    headers: { "Content-Type": contentTypes[image.media] },
  });
}
