import type { PrismaClient } from "@prisma/client";

const procedures = [
  { code: "PROC-ECG", name: "ECG", amount: 25 },
  { code: "PROC-DRESS", name: "Wound dressing", amount: 15 },
  { code: "PROC-NEB", name: "Nebulizer session", amount: 10 },
];

const payers = [
  { name: "National Health Fund", coveragePercent: 80 },
  { name: "Gulf Insurance", coveragePercent: 70 },
];

async function savePrice(
  prisma: PrismaClient,
  row: { code: string; name: string; category: string; amount: number; catalogId?: string },
) {
  const existing = await prisma.servicePrice.findUnique({ where: { code: row.code } });
  if (existing) {
    await prisma.servicePrice.update({
      where: { code: row.code },
      data: { name: row.name, category: row.category, catalogId: row.catalogId ?? null },
    });
    return;
  }
  await prisma.servicePrice.create({
    data: {
      code: row.code,
      name: row.name,
      category: row.category,
      amount: row.amount,
      catalogId: row.catalogId ?? null,
    },
  });
}

export async function seedBilling(prisma: PrismaClient) {
  await savePrice(prisma, { code: "CONSULT", name: "Consultation", category: "CONSULTATION", amount: 40 });
  await savePrice(prisma, { code: "BED-GENERAL", name: "General ward bed-day", category: "BED_DAY", amount: 80 });
  await savePrice(prisma, { code: "BED-ICU", name: "Intensive care bed-day", category: "BED_DAY", amount: 250 });
  await savePrice(prisma, { code: "BED-ISOLATION", name: "Isolation bed-day", category: "BED_DAY", amount: 150 });
  for (const procedure of procedures) {
    await savePrice(prisma, { ...procedure, category: "PROCEDURE" });
  }

  const tests = await prisma.labTest.findMany();
  for (const test of tests) {
    await savePrice(prisma, {
      code: test.code,
      name: test.name,
      category: "LAB",
      amount: test.price,
      catalogId: test.id,
    });
  }
  const exams = await prisma.radiologyExam.findMany();
  for (const exam of exams) {
    await savePrice(prisma, {
      code: `${exam.modality}:${exam.name}`,
      name: exam.name,
      category: "RADIOLOGY",
      amount: exam.price,
      catalogId: exam.id,
    });
  }
  const drugs = await prisma.formularyDrug.findMany();
  for (const drug of drugs) {
    await savePrice(prisma, {
      code: `DRUG:${drug.id}`,
      name: `${drug.genericName} ${drug.strength} ${drug.form}`,
      category: "DRUG",
      amount: drug.unitPrice,
      catalogId: drug.id,
    });
  }

  for (const payer of payers) {
    const existing = await prisma.payer.findUnique({ where: { name: payer.name } });
    if (!existing) {
      await prisma.payer.create({ data: payer });
    }
  }
}
