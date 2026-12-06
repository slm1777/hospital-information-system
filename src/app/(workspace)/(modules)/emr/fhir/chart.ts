import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const chartInclude = {
  encounters: {
    orderBy: { visitDate: "desc" },
    include: {
      doctor: { select: { name: true } },
      diagnoses: { include: { icd10: { select: { code: true, description: true } } } },
    },
  },
  medications: { orderBy: { startDate: "desc" } },
  allergies: { orderBy: { allergen: "asc" } },
  immunizations: { orderBy: { date: "desc" } },
  problems: { orderBy: { name: "asc" } },
  orders: {
    where: { status: { not: "CANCELLED" } },
    orderBy: { orderedAt: "desc" },
    include: {
      labTest: { select: { name: true, code: true } },
      radiologyExam: { select: { name: true, modality: true } },
      labResult: true,
      radiologyStudy: { include: { report: true, pacsStudy: true } },
    },
  },
} satisfies Prisma.PatientInclude;

export type LocalChart = Prisma.PatientGetPayload<{ include: typeof chartInclude }>;

export async function loadChart(patientId: string) {
  return prisma.patient.findUnique({ where: { id: patientId }, include: chartInclude });
}
