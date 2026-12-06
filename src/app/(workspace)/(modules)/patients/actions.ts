"use server";

import { Prisma } from "@prisma/client";
import { redirect } from "next/navigation";
import { logAction } from "@/lib/audit";
import { recordStep } from "@/lib/workflows/record";
import { canEditPatients } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import {
  formatDateOnly,
  isFutureDate,
  parseDateOnly,
  patientFields,
  readPatientFields,
  type PatientFieldValues,
} from "./schema";

export type DuplicateMatch = {
  id: string;
  mrn: string;
  fullName: string;
  nationalId: string;
  reason: string;
};

export type PatientFormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  duplicates?: DuplicateMatch[];
  values: PatientFieldValues;
};

async function requirePatientEditor() {
  const user = await requireModule("patients");
  if (!canEditPatients(user.role)) {
    redirect("/access-denied");
  }
  return user;
}

async function nextMrn(tx: Prisma.TransactionClient) {
  const latest = await tx.patient.findFirst({
    orderBy: { mrn: "desc" },
    select: { mrn: true },
  });
  const current = latest ? Number(latest.mrn.replace(/\D/g, "")) : 0;
  const sequence = Number.isFinite(current) ? current + 1 : 1;
  return `MRN-${String(sequence).padStart(6, "0")}`;
}

async function findDuplicates(input: {
  nationalId: string;
  fullName: string;
  dateOfBirth: Date;
  excludeId?: string;
}) {
  const exclude = input.excludeId ? { id: { not: input.excludeId } } : {};
  const [byNationalId, bornOnDate] = await Promise.all([
    prisma.patient.findMany({
      where: { nationalId: input.nationalId, ...exclude },
      select: { id: true, mrn: true, fullName: true, nationalId: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.patient.findMany({
      where: { dateOfBirth: input.dateOfBirth, ...exclude },
      select: { id: true, mrn: true, fullName: true, nationalId: true },
      orderBy: { createdAt: "asc" },
    }),
  ]);
  const normalizedName = input.fullName.trim().toLocaleLowerCase();
  const byName = bornOnDate.filter(
    (row) => row.fullName.trim().toLocaleLowerCase() === normalizedName,
  );
  const rows = [...byNationalId];
  for (const row of byName) {
    if (!rows.some((existing) => existing.id === row.id)) {
      rows.push(row);
    }
  }

  return rows.map((row) => ({
    id: row.id,
    mrn: row.mrn,
    fullName: row.fullName,
    nationalId: row.nationalId,
    reason:
      row.nationalId === input.nationalId
        ? "Same national ID"
        : "Same name and date of birth",
  }));
}

function patientData(values: PatientFieldValues) {
  return {
    nationalId: values.nationalId,
    fullName: values.fullName,
    dateOfBirth: parseDateOnly(values.dateOfBirth),
    sex: values.sex,
    phone: values.phone,
    address: values.address,
    governorate: values.governorate,
    city: values.city,
    district: values.district,
    emergencyContactName: values.emergencyContactName,
    emergencyContactPhone: values.emergencyContactPhone,
    insuranceProvider: values.insuranceProvider,
    policyNumber: values.policyNumber,
    bloodGroup: values.bloodGroup === "" ? null : values.bloodGroup,
  };
}

async function createPatientRecord(data: ReturnType<typeof patientData>) {
  const insert = () =>
    prisma.$transaction(async (tx) => {
      const mrn = await nextMrn(tx);
      return tx.patient.create({ data: { mrn, ...data } });
    });

  try {
    return await insert();
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return insert();
    }
    throw error;
  }
}

function invalidState(
  values: PatientFieldValues,
  error: ReturnType<typeof patientFields.safeParse>,
): PatientFormState {
  const fieldErrors: Record<string, string> = {};
  if (!error.success) {
    for (const issue of error.error.issues) {
      const key = String(issue.path[0] ?? "form");
      fieldErrors[key] ??= issue.message;
    }
  }
  return { values, fieldErrors, error: "Check the highlighted fields." };
}

export async function registerPatient(
  _previous: PatientFormState,
  formData: FormData,
): Promise<PatientFormState> {
  const actor = await requirePatientEditor();
  const values = readPatientFields(formData);
  const parsed = patientFields.safeParse(values);
  if (!parsed.success) {
    return invalidState(values, parsed);
  }

  const dateOfBirth = parseDateOnly(parsed.data.dateOfBirth);
  if (isFutureDate(dateOfBirth)) {
    return {
      values,
      error: "Date of birth cannot be in the future.",
      fieldErrors: { dateOfBirth: "Date of birth cannot be in the future." },
    };
  }

  const duplicates = await findDuplicates({
    nationalId: parsed.data.nationalId,
    fullName: parsed.data.fullName,
    dateOfBirth,
  });
  if (duplicates.length > 0 && formData.get("confirmDuplicate") !== "yes") {
    return {
      values,
      duplicates,
      error: "A matching patient already exists. Confirm to register anyway.",
    };
  }

  const data = patientData(parsed.data);
  const patient = await createPatientRecord(data);

  await logAction({
    userId: actor.id,
    patientId: patient.id,
    action: "CREATE",
    entity: "Patient",
    entityId: patient.id,
    details: { mrn: patient.mrn },
  });
  await recordStep({ workflow: "outpatient", subjectId: patient.id, to: "registered", userId: actor.id });

  redirect(`/patients/${patient.id}`);
}

export async function updatePatient(
  _previous: PatientFormState,
  formData: FormData,
): Promise<PatientFormState> {
  const actor = await requirePatientEditor();
  const patientId = String(formData.get("patientId") ?? "");
  const values = readPatientFields(formData);
  const parsed = patientFields.safeParse(values);
  if (!parsed.success) {
    return invalidState(values, parsed);
  }

  const existing = await prisma.patient.findUnique({ where: { id: patientId } });
  if (!existing) {
    return { values, error: "This patient no longer exists." };
  }

  const dateOfBirth = parseDateOnly(parsed.data.dateOfBirth);
  if (isFutureDate(dateOfBirth)) {
    return {
      values,
      error: "Date of birth cannot be in the future.",
      fieldErrors: { dateOfBirth: "Date of birth cannot be in the future." },
    };
  }

  const duplicates = await findDuplicates({
    nationalId: parsed.data.nationalId,
    fullName: parsed.data.fullName,
    dateOfBirth,
    excludeId: existing.id,
  });
  if (duplicates.length > 0 && formData.get("confirmDuplicate") !== "yes") {
    return {
      values,
      duplicates,
      error: "A matching patient already exists. Confirm to save anyway.",
    };
  }

  const data = patientData(parsed.data);
  const updated = await prisma.patient.update({
    where: { id: existing.id },
    data,
  });

  const changed: string[] = [
    "nationalId",
    "fullName",
    "phone",
    "address",
    "governorate",
    "city",
    "district",
    "emergencyContactName",
    "emergencyContactPhone",
    "insuranceProvider",
    "policyNumber",
    "sex",
    "bloodGroup",
  ].filter((field) => existing[field as keyof typeof existing] !== updated[field as keyof typeof updated]);
  if (formatDateOnly(existing.dateOfBirth) !== formatDateOnly(updated.dateOfBirth)) {
    changed.push("dateOfBirth");
  }

  await logAction({
    userId: actor.id,
    patientId: updated.id,
    action: "UPDATE",
    entity: "Patient",
    entityId: updated.id,
    details: { fields: changed },
  });

  redirect(`/patients/${updated.id}`);
}

export async function setSharingConsent(formData: FormData) {
  const actor = await requirePatientEditor();
  const patientId = String(formData.get("patientId") ?? "");
  const sharingConsent = formData.get("sharingConsent") === "yes";
  const existing = await prisma.patient.findUnique({
    where: { id: patientId },
    select: { id: true, sharingConsent: true },
  });
  if (!existing) {
    redirect("/patients");
  }
  if (existing.sharingConsent !== sharingConsent) {
    await prisma.patient.update({ where: { id: existing.id }, data: { sharingConsent } });
    await logAction({
      userId: actor.id,
      patientId: existing.id,
      action: "UPDATE",
      entity: "Patient",
      entityId: existing.id,
      details: { fields: ["sharingConsent"] },
    });
  }
  const returnTo = String(formData.get("returnTo") ?? "");
  const allowed = new Set([
    `/patients/${existing.id}`,
    `/patients/${existing.id}?tab=overview`,
    `/patients/${existing.id}?tab=emr`,
  ]);
  redirect(allowed.has(returnTo) ? returnTo : `/patients/${existing.id}`);
}
