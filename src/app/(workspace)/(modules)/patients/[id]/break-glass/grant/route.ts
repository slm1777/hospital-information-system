import { redirect } from "next/navigation";
import { z } from "zod";
import { logAction } from "@/lib/audit";
import { chartReturnPath, doctorMayOpen } from "@/lib/break-glass";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";

const reasonSchema = z.string().trim().min(10).max(500);

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireModule("patients");
  const { id } = await context.params;
  const patient = await prisma.patient.findUnique({ where: { id }, select: { id: true } });
  if (!patient) {
    return new Response("This patient was not found.", { status: 404 });
  }
  const form = await request.formData();
  const next = chartReturnPath(patient.id, String(form.get("next") ?? ""));
  if (user.role !== "DOCTOR" || (await doctorMayOpen(user.id, patient.id))) {
    redirect(next);
  }
  const parsed = reasonSchema.safeParse(form.get("reason"));
  if (!parsed.success) {
    redirect(`/patients/${patient.id}/break-glass?next=${encodeURIComponent(next)}&error=reason`);
  }
  const glass = await prisma.breakGlass.create({
    data: { userId: user.id, patientId: patient.id, reason: parsed.data },
  });
  await logAction({
    userId: user.id,
    patientId: patient.id,
    action: "CREATE",
    entity: "BreakGlass",
    entityId: glass.id,
    details: { patientId: patient.id, breakGlass: true },
  });
  redirect(next);
}
