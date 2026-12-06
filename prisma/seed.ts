import { BedType, DepartmentType, ImagingModality, PrismaClient, Role, Weekday } from "@prisma/client";
import bcrypt from "bcryptjs";
import { formularyCatalog } from "./formulary";
import { seedBilling } from "./billing-seed";
import { seedHr } from "./hr-seed";
import { seedDemoClinic } from "./demo-clinic";
import { seedInventory } from "./inventory-seed";
import { drugInteractions } from "../src/lib/cdss/interactions";
import { cdssRules } from "../src/lib/cdss/rules";
import { icd10Codes } from "./icd10-codes";
import { areaCatalog, notifiableCatalog } from "../src/app/(workspace)/(modules)/public-health/catalog";
import { labCatalog } from "./lab-catalog";
import { radiologyCatalog } from "./radiology-catalog";

const prisma = new PrismaClient();

const departments: { name: string; type: DepartmentType }[] = [
  { name: "Emergency Medicine", type: DepartmentType.CLINICAL },
  { name: "Laboratory", type: DepartmentType.CLINICAL },
  { name: "Radiology", type: DepartmentType.CLINICAL },
  { name: "Pharmacy", type: DepartmentType.CLINICAL },
  { name: "Nursing", type: DepartmentType.CLINICAL },
  { name: "Administration", type: DepartmentType.NON_CLINICAL },
  { name: "Finance", type: DepartmentType.NON_CLINICAL },
  { name: "Human Resources", type: DepartmentType.NON_CLINICAL },
  { name: "Supply Chain", type: DepartmentType.NON_CLINICAL },
  { name: "Reception", type: DepartmentType.NON_CLINICAL },
];

const users: { name: string; email: string; role: Role; department: string }[] =
  [
    {
      name: "Hospital Admin",
      email: "admin@hospital.test",
      role: Role.ADMIN,
      department: "Administration",
    },
    {
      name: "Attending Doctor",
      email: "doctor@hospital.test",
      role: Role.DOCTOR,
      department: "Emergency Medicine",
    },
    {
      name: "Ward Nurse",
      email: "nurse@hospital.test",
      role: Role.NURSE,
      department: "Nursing",
    },
    {
      name: "Laboratory Technologist",
      email: "lab@hospital.test",
      role: Role.LAB_TECH,
      department: "Laboratory",
    },
    {
      name: "Pathologist",
      email: "pathologist@hospital.test",
      role: Role.PATHOLOGIST,
      department: "Laboratory",
    },
    {
      name: "Staff Radiologist",
      email: "radiologist@hospital.test",
      role: Role.RADIOLOGIST,
      department: "Radiology",
    },
    {
      name: "Staff Pharmacist",
      email: "pharmacist@hospital.test",
      role: Role.PHARMACIST,
      department: "Pharmacy",
    },
    {
      name: "Front Desk Receptionist",
      email: "receptionist@hospital.test",
      role: Role.RECEPTIONIST,
      department: "Reception",
    },
    {
      name: "Hospital Accountant",
      email: "accountant@hospital.test",
      role: Role.ACCOUNTANT,
      department: "Finance",
    },
    {
      name: "HR Officer",
      email: "hr@hospital.test",
      role: Role.HR_OFFICER,
      department: "Human Resources",
    },
    {
      name: "Inventory Manager",
      email: "inventory@hospital.test",
      role: Role.INVENTORY_MANAGER,
      department: "Supply Chain",
    },
  ];

async function main() {
  const passwordHash = await bcrypt.hash("Password123!", 12);
  const departmentIds = new Map<string, string>();

  for (const department of departments) {
    const saved = await prisma.department.upsert({
      where: { name: department.name },
      update: { type: department.type },
      create: department,
    });
    departmentIds.set(saved.name, saved.id);
  }

  for (const user of users) {
    const departmentId = departmentIds.get(user.department);
    if (!departmentId) {
      throw new Error(`Missing department ${user.department}`);
    }

    await prisma.user.upsert({
      where: { email: user.email },
      update: {
        name: user.name,
        passwordHash,
        role: user.role,
        departmentId,
        active: true,
      },
      create: {
        name: user.name,
        email: user.email,
        passwordHash,
        role: user.role,
        departmentId,
        active: true,
      },
    });
  }

  for (const rule of cdssRules) {
    await prisma.cdssRuleSetting.upsert({
      where: { ruleId: rule.id },
      update: {},
      create: { ruleId: rule.id, enabled: true },
    });
  }

  for (const entry of drugInteractions) {
    await prisma.drugInteraction.upsert({
      where: { drugA_drugB: { drugA: entry.drugA, drugB: entry.drugB } },
      update: {
        severity: entry.severity,
        effect: entry.effect,
        suggestedAction: entry.suggestedAction,
      },
      create: entry,
    });
  }

  for (const entry of formularyCatalog) {
    await prisma.formularyDrug.upsert({
      where: {
        genericName_brand_form_strength: {
          genericName: entry.genericName,
          brand: entry.brand,
          form: entry.form,
          strength: entry.strength,
        },
      },
      update: {
        drugClass: entry.drugClass,
        unitPrice: entry.unitPrice,
      },
      create: {
        genericName: entry.genericName,
        brand: entry.brand,
        drugClass: entry.drugClass,
        form: entry.form,
        strength: entry.strength,
        unitPrice: entry.unitPrice,
      },
    });
  }

  for (const area of areaCatalog) {
    await prisma.area.upsert({
      where: {
        governorate_city_district: {
          governorate: area.governorate,
          city: area.city,
          district: area.district,
        },
      },
      update: { latitude: area.latitude, longitude: area.longitude },
      create: area,
    });
  }

  for (const disease of notifiableCatalog) {
    await prisma.notifiableDisease.upsert({
      where: { prefix: disease.prefix },
      update: { name: disease.name },
      create: disease,
    });
  }

  for (const entry of icd10Codes) {
    await prisma.icd10Code.upsert({
      where: { code: entry.code },
      update: { description: entry.description },
      create: entry,
    });
  }

  for (const entry of labCatalog) {
    const test = await prisma.labTest.upsert({
      where: { code: entry.code },
      update: {
        name: entry.name,
        specimenType: entry.specimenType,
        unit: entry.unit,
        price: entry.price,
      },
      create: {
        code: entry.code,
        name: entry.name,
        specimenType: entry.specimenType,
        unit: entry.unit,
        price: entry.price,
      },
    });
    for (const range of entry.ranges) {
      await prisma.labReferenceRange.upsert({
        where: {
          labTestId_sex_ageGroup: {
            labTestId: test.id,
            sex: range.sex,
            ageGroup: range.ageGroup,
          },
        },
        update: { low: range.low, high: range.high },
        create: {
          labTestId: test.id,
          sex: range.sex,
          ageGroup: range.ageGroup,
          low: range.low,
          high: range.high,
        },
      });
    }
  }

  for (const exam of radiologyCatalog) {
    const saved = await prisma.radiologyExam.upsert({
      where: { modality_name: { modality: exam.modality, name: exam.name } },
      update: { bodyPart: exam.bodyPart, price: exam.price },
      create: exam,
    });
    const title = `${exam.modality === "US" ? "Ultrasound" : exam.modality === "XRAY" ? "X-ray" : exam.modality} ${exam.name}`;
    const template = {
      technique: `${title} of the ${exam.bodyPart.toLowerCase()}, standard protocol.`,
      findings: `Template findings for ${title}. Replace this sentence with the examination findings.`,
      impression: `Template impression for ${title}. Replace this sentence with the conclusion.`,
    };
    await prisma.reportTemplate.upsert({
      where: { radiologyExamId: saved.id },
      update: template,
      create: { radiologyExamId: saved.id, ...template },
    });
  }

  const rooms: { name: string; modality: ImagingModality; location: string; slotMinutes: number }[] = [
    { name: "X-ray 1", modality: ImagingModality.XRAY, location: "Radiology ground floor", slotMinutes: 20 },
    { name: "X-ray 2", modality: ImagingModality.XRAY, location: "Radiology ground floor", slotMinutes: 20 },
    { name: "CT 1", modality: ImagingModality.CT, location: "Radiology first floor", slotMinutes: 30 },
    { name: "MRI 1", modality: ImagingModality.MRI, location: "Radiology first floor", slotMinutes: 45 },
    { name: "Ultrasound 1", modality: ImagingModality.US, location: "Radiology ground floor", slotMinutes: 30 },
  ];
  for (const room of rooms) {
    await prisma.modalityRoom.upsert({
      where: { modality_name: { modality: room.modality, name: room.name } },
      update: { location: room.location, slotMinutes: room.slotMinutes },
      create: room,
    });
  }

  const attending = await prisma.user.findUnique({ where: { email: "doctor@hospital.test" } });
  const emergency = await prisma.department.findUnique({ where: { name: "Emergency Medicine" } });
  if (attending && emergency) {
    for (const weekday of Object.values(Weekday)) {
      await prisma.doctorSchedule.upsert({
        where: {
          doctorId_departmentId_weekday: {
            doctorId: attending.id,
            departmentId: emergency.id,
            weekday,
          },
        },
        update: {},
        create: {
          doctorId: attending.id,
          departmentId: emergency.id,
          weekday,
          startMinutes: 9 * 60,
          endMinutes: 13 * 60,
          slotMinutes: 20,
        },
      });
    }
  }

  if (emergency) {
    const wards: { name: string; beds: { number: string; type: BedType }[] }[] = [
      {
        name: "General Ward",
        beds: [
          { number: "1", type: BedType.GENERAL },
          { number: "2", type: BedType.GENERAL },
          { number: "3", type: BedType.GENERAL },
          { number: "4", type: BedType.ISOLATION },
        ],
      },
      {
        name: "Intensive Care",
        beds: [
          { number: "1", type: BedType.ICU },
          { number: "2", type: BedType.ICU },
        ],
      },
    ];
    for (const ward of wards) {
      const saved = await prisma.ward.upsert({
        where: { name: ward.name },
        update: {},
        create: { name: ward.name, departmentId: emergency.id },
      });
      for (const bed of ward.beds) {
        await prisma.bed.upsert({
          where: { wardId_number: { wardId: saved.id, number: bed.number } },
          update: {},
          create: {
            wardId: saved.id,
            number: bed.number,
            type: bed.type,
            status: "AVAILABLE",
          },
        });
      }
    }
  }

  await seedInventory(prisma);
  await seedBilling(prisma);
  await seedHr(prisma);
  await seedDemoClinic(prisma);
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
