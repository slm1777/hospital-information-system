"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { recordStep } from "@/lib/workflows/record";

export async function reviewResultAction(formData: FormData) {
  const user = await requireUser();
  if (user.role !== "DOCTOR" && user.role !== "ADMIN") {
    redirect("/access-denied");
  }
  const orderId = String(formData.get("orderId") ?? "");
  const order = await prisma.order.findUnique({ where: { id: orderId }, select: { id: true, orderedById: true, status: true } });
  if (!order || order.status !== "COMPLETED") {
    redirect("/inbox");
  }
  if (user.role === "DOCTOR" && order.orderedById !== user.id) {
    redirect("/access-denied");
  }
  await recordStep({ workflow: "review", subjectId: order.id, to: "reviewed", userId: user.id });
  await logAction({
    userId: user.id,
    action: "UPDATE",
    entity: "Order",
    entityId: order.id,
    details: { status: "reviewed" },
  });
  revalidatePath("/inbox");
  redirect("/inbox");
}
