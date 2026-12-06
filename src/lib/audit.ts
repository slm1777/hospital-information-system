import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

export const auditActions = [
  "CREATE",
  "UPDATE",
  "VIEW",
  "LOGIN",
  "LOGIN_FAILED",
] as const;

const logActionSchema = z.object({
  userId: z.string().min(1).optional(),
  patientId: z.string().min(1).optional(),
  action: z.enum(auditActions),
  entity: z.string().min(1),
  entityId: z.string().min(1),
});

export type AuditAction = (typeof auditActions)[number];

export async function logAction(input: {
  userId?: string;
  patientId?: string;
  action: AuditAction;
  entity: string;
  entityId: string;
  details?: Prisma.InputJsonValue;
}) {
  const parsed = logActionSchema.parse(input);
  if (parsed.action !== "LOGIN_FAILED" && !parsed.userId) {
    throw new Error("userId is required for this audit action");
  }

  return prisma.auditLog.create({
    data: {
      userId: parsed.userId ?? null,
      patientId: parsed.patientId ?? null,
      action: parsed.action,
      entity: parsed.entity,
      entityId: parsed.entityId,
      ...(input.details !== undefined ? { details: input.details } : {}),
    },
  });
}
