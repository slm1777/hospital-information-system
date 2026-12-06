import { deflateSync } from "node:zlib";
import type { AppointmentStatus, PrismaClient, Sex } from "@prisma/client";
import { writePacsFile } from "../src/app/(workspace)/(modules)/pacs/files";
import { areaCatalog, notifiableCatalog } from "../src/app/(workspace)/(modules)/public-health/catalog";

const firstNames = [
  "Omar", "Layla", "Youssef", "Mariam", "Karim", "Hana", "Adam", "Farida", "Hassan", "Nour",
  "Tarek", "Amina", "Mahmoud", "Yasmin", "Ali", "Dina", "Ibrahim", "Amira", "Khaled", "Rana",
  "Mostafa", "Habiba", "Sherif", "Malak", "Wael", "Menna", "Amr", "Aya", "Fares", "Noura",
  "Ziad", "Fatma", "Seif", "Jana", "Hamza", "Lina", "Bilal", "Lamia", "Adel", "Hagar",
  "Nader", "Reem", "Ramy", "Ghada", "Tamer", "Noha", "Hesham", "Esraa", "Magdy", "Doaa",
  "Bassem", "Inas", "Hany", "Mona", "Samir", "Nadia", "Refaat", "Abeer", "Lotfy", "Shahd",
];

const familyNames = [
  "El-Sayed", "Hassan", "Farouk", "Mansour", "Fathy", "Soliman", "Gaber", "Ezzat", "Kamel", "Nassar",
  "Shawky", "Darwish", "Hamdy", "Sabry", "Radi", "Zaki", "Badr", "Abdel Nour", "Lotfy", "Refaat",
];

const bloodGroups = ["A_POSITIVE", "A_NEGATIVE", "B_POSITIVE", "O_POSITIVE", "O_NEGATIVE", "AB_POSITIVE"] as const;

const extraStaff: { name: string; title: string; department: string; salary: number; allowances: number }[] = [
  { name: "Farida Mansour", title: "Staff Nurse", department: "Nursing", salary: 1100, allowances: 80 },
  { name: "Hassan Fathy", title: "Staff Nurse", department: "Nursing", salary: 1150, allowances: 80 },
  { name: "Mariam Soliman", title: "Staff Nurse", department: "Nursing", salary: 1100, allowances: 80 },
  { name: "Youssef Gaber", title: "Emergency Physician", department: "Emergency Medicine", salary: 1800, allowances: 150 },
  { name: "Amina Ezzat", title: "Emergency Physician", department: "Emergency Medicine", salary: 1800, allowances: 150 },
  { name: "Karim Kamel", title: "Laboratory Technician", department: "Laboratory", salary: 1000, allowances: 50 },
  { name: "Hana Nassar", title: "Laboratory Technician", department: "Laboratory", salary: 1000, allowances: 50 },
  { name: "Tarek Shawky", title: "Radiographer", department: "Radiology", salary: 1200, allowances: 70 },
  { name: "Dina Darwish", title: "Radiographer", department: "Radiology", salary: 1200, allowances: 70 },
  { name: "Ali Hamdy", title: "Pharmacy Technician", department: "Pharmacy", salary: 1050, allowances: 60 },
  { name: "Rana Sabry", title: "Pharmacy Technician", department: "Pharmacy", salary: 1050, allowances: 60 },
  { name: "Mostafa Radi", title: "Reception Clerk", department: "Reception", salary: 850, allowances: 40 },
  { name: "Habiba Zaki", title: "Reception Clerk", department: "Reception", salary: 850, allowances: 40 },
  { name: "Wael Badr", title: "Accounts Clerk", department: "Finance", salary: 1100, allowances: 70 },
  { name: "Amira Lotfy", title: "Accounts Clerk", department: "Finance", salary: 1100, allowances: 70 },
  { name: "Sherif Refaat", title: "HR Assistant", department: "Human Resources", salary: 1000, allowances: 60 },
  { name: "Malak Abdel Nour", title: "Storekeeper", department: "Supply Chain", salary: 950, allowances: 50 },
  { name: "Fares El-Sayed", title: "Ward Clerk", department: "Administration", salary: 900, allowances: 40 },
  { name: "Noura Farouk", title: "Porter", department: "Administration", salary: 800, allowances: 30 },
];

function utcDaysAgo(days: number) {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() - days));
}

function yearsAgo(years: number, month = 0, day = 15) {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear() - years, month, day));
}

function localSlot(dayOffset: number, minutesFromNine: number) {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset, 9, minutesFromNine, 0, 0);
}

function crc32(buf: Buffer) {
  let crc = ~0;
  for (const byte of buf) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return ~crc >>> 0;
}

function pngChunk(type: string, data: Buffer) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

function samplePng(red: number, green: number, blue: number) {
  const width = 64;
  const height = 64;
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const row = y * (width * 3 + 1);
    raw[row] = 0;
    for (let x = 0; x < width; x += 1) {
      const index = row + 1 + x * 3;
      const shade = (x + y) % 8 === 0 ? 40 : 0;
      raw[index] = Math.min(255, red + shade);
      raw[index + 1] = Math.min(255, green + shade);
      raw[index + 2] = Math.min(255, blue + shade);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function ageGroupFor(dateOfBirth: Date, on: Date) {
  let years = on.getUTCFullYear() - dateOfBirth.getUTCFullYear();
  const month = on.getUTCMonth() - dateOfBirth.getUTCMonth();
  if (month < 0 || (month === 0 && on.getUTCDate() < dateOfBirth.getUTCDate())) {
    years -= 1;
  }
  if (years < 5) return "0-4";
  if (years < 15) return "5-14";
  if (years < 25) return "15-24";
  if (years < 45) return "25-44";
  if (years < 65) return "45-64";
  return "65+";
}

function diseaseFor(code: string) {
  const matches = notifiableCatalog.filter(
    (disease) => code === disease.prefix || code.startsWith(`${disease.prefix}.`),
  );
  matches.sort((left, right) => right.prefix.length - left.prefix.length);
  return matches[0] ?? null;
}

type BuiltPatient = {
  id: string;
  mrn: string;
  sex: Sex;
  dateOfBirth: Date;
  governorate: string;
  city: string;
  encounterId: string;
  visitDate: Date;
};

export async function seedDemoClinic(prisma: PrismaClient) {
  const already = await prisma.patient.findUnique({ where: { mrn: "MRN-000001" }, select: { id: true } });
  if (already) {
    return;
  }

  const [doctor, nurse, labTech, pathologist, radiologist, pharmacist, accountant, hrOfficer, emergency] =
    await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { email: "doctor@hospital.test" } }),
      prisma.user.findUniqueOrThrow({ where: { email: "nurse@hospital.test" } }),
      prisma.user.findUniqueOrThrow({ where: { email: "lab@hospital.test" } }),
      prisma.user.findUniqueOrThrow({ where: { email: "pathologist@hospital.test" } }),
      prisma.user.findUniqueOrThrow({ where: { email: "radiologist@hospital.test" } }),
      prisma.user.findUniqueOrThrow({ where: { email: "pharmacist@hospital.test" } }),
      prisma.user.findUniqueOrThrow({ where: { email: "accountant@hospital.test" } }),
      prisma.user.findUniqueOrThrow({ where: { email: "hr@hospital.test" } }),
      prisma.department.findUniqueOrThrow({ where: { name: "Emergency Medicine" } }),
    ]);

  await seedEmployees(prisma, hrOfficer.id);
  const patients = await seedPatients(prisma, doctor.id);
  await seedAppointments(prisma, doctor.id, emergency.id, patients);
  await seedAdmissions(prisma, doctor.id, patients);
  await seedClinicalOrders(prisma, {
    doctorId: doctor.id,
    nurseId: nurse.id,
    labTechId: labTech.id,
    pathologistId: pathologist.id,
    radiologistId: radiologist.id,
    pharmacistId: pharmacist.id,
    patients,
  });
  await seedInvoices(prisma, accountant.id, patients);
  await seedCaseReports(prisma);
  await seedJourney(prisma, doctor.id, nurse.id, accountant.id);
}

async function seedEmployees(prisma: PrismaClient, hrOfficerId: string) {
  const departments = new Map(
    (await prisma.department.findMany()).map((department) => [department.name, department.id]),
  );
  let sequence = (await prisma.employee.count()) + 1;
  for (const person of extraStaff) {
    const departmentId = departments.get(person.department);
    if (!departmentId) {
      throw new Error(`Missing department ${person.department}`);
    }
    const existing = await prisma.employee.findFirst({ where: { fullName: person.name, jobTitle: person.title } });
    if (existing) {
      continue;
    }
    await prisma.employee.create({
      data: {
        staffNumber: `EMP-${String(sequence).padStart(6, "0")}`,
        fullName: person.name,
        jobTitle: person.title,
        departmentId,
        hireDate: new Date(Date.UTC(2019, sequence % 12, 1)),
        contractType: sequence % 5 === 0 ? "FIXED_TERM" : "PERMANENT",
        basicSalary: person.salary,
        allowances: person.allowances,
        licenseNumber: person.title.includes("Nurse") ? `LIC-NUR-${sequence}` : "",
        licenseExpiry: person.title.includes("Nurse") && sequence % 2 === 0 ? utcDaysAgo(-25) : null,
      },
    });
    sequence += 1;
  }

  const employees = await prisma.employee.findMany({ where: { active: true } });
  const now = new Date();
  for (let back = 2; back >= 1; back -= 1) {
    const stamp = new Date(now.getFullYear(), now.getMonth() - back, 1);
    const year = stamp.getFullYear();
    const month = stamp.getMonth() + 1;
    const existing = await prisma.payrollRun.findUnique({ where: { year_month: { year, month } } });
    if (existing) {
      continue;
    }
    await prisma.payrollRun.create({
      data: {
        year,
        month,
        createdById: hrOfficerId,
        payslips: {
          create: employees.map((employee) => {
            const deductions = employee.basicSalary > 1500 ? 100 : 40;
            const net = Math.round((employee.basicSalary + employee.allowances - deductions) * 100) / 100;
            return {
              employeeId: employee.id,
              basicSalary: employee.basicSalary,
              allowances: employee.allowances,
              overtime: 0,
              deductions,
              unpaidLeave: 0,
              net,
            };
          }),
        },
      },
    });
  }

  const sample = employees.slice(0, 8);
  for (const employee of sample) {
    for (let back = 1; back <= 5; back += 1) {
      const date = utcDaysAgo(back);
      await prisma.attendanceDay.upsert({
        where: { employeeId_date: { employeeId: employee.id, date } },
        update: {},
        create: { employeeId: employee.id, date, status: back === 3 ? "LATE" : "PRESENT", overtimeHours: back === 1 ? 2 : 0 },
      });
    }
  }

  const nurseEmployee = employees.find((employee) => employee.jobTitle === "Ward Nurse") ?? sample[0];
  const clerk = employees.find((employee) => employee.jobTitle === "Reception Clerk") ?? sample[1];
  if (nurseEmployee) {
    await prisma.leaveRequest.create({
      data: {
        employeeId: nurseEmployee.id,
        type: "ANNUAL",
        startDate: utcDaysAgo(-10),
        endDate: utcDaysAgo(-12),
        days: 3,
        status: "PENDING",
      },
    });
  }
  if (clerk) {
    await prisma.leaveRequest.create({
      data: {
        employeeId: clerk.id,
        type: "SICK",
        startDate: utcDaysAgo(20),
        endDate: utcDaysAgo(19),
        days: 2,
        status: "APPROVED",
        decidedById: hrOfficerId,
        decidedAt: utcDaysAgo(21),
      },
    });
  }

  const monday = startOfWeek(new Date());
  for (const employee of employees.filter((person) => person.jobTitle.includes("Nurse")).slice(0, 3)) {
    for (let day = 0; day < 5; day += 1) {
      const date = new Date(monday);
      date.setDate(monday.getDate() + day);
      const slot = day % 2 === 0 ? "MORNING" : "EVENING";
      await prisma.shift.upsert({
        where: { employeeId_date_slot: { employeeId: employee.id, date, slot } },
        update: {},
        create: { employeeId: employee.id, departmentId: employee.departmentId, date, slot },
      });
    }
  }
}

function startOfWeek(date: Date) {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = copy.getDay();
  const delta = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + delta);
  return copy;
}

async function seedPatients(prisma: PrismaClient, doctorId: string) {
  const places = areaCatalog.filter((area) => area.city || area.governorate);
  const built: BuiltPatient[] = [];
  const complaints = [
    "Cough and fever for two days",
    "Sore throat",
    "Abdominal pain",
    "Headache",
    "Shortness of breath",
    "Routine follow-up",
    "Chest pain on exertion",
    "Loose stools since yesterday",
  ];
  const codes = ["J06.9", "J45.909", "E11.9", "I10", "K21.0", "M54.5", "N39.0", "R50.9"];

  for (let index = 0; index < 60; index += 1) {
    const assigned = clinicCase(index, places);
    const place = assigned.place;
    const age = ageFor(index);
    const sex: Sex = index % 2 === 0 ? "FEMALE" : "MALE";
    const mrn = `MRN-${String(index + 1).padStart(6, "0")}`;
    const visitDate = utcDaysAgo(assigned.visit);
    const patient = await prisma.patient.create({
      data: {
        mrn,
        nationalId: `9${String(index + 1).padStart(13, "0")}`,
        fullName: `${firstNames[index]} ${familyNames[index % familyNames.length]}`,
        dateOfBirth: yearsAgo(age.years, age.month, age.day),
        sex,
        phone: `010${String(20000000 + index)}`,
        governorate: place.governorate,
        city: place.city,
        district: place.district,
        address: "",
        emergencyContactName: `${familyNames[(index + 3) % familyNames.length]} family`,
        emergencyContactPhone: `011${String(30000000 + index)}`,
        insuranceProvider: index % 3 === 0 ? "" : index % 3 === 1 ? "National Health Fund" : "Gulf Insurance",
        policyNumber: index % 3 === 0 ? "" : `POL-${mrn}`,
        bloodGroup: bloodGroups[index % bloodGroups.length],
        sharingConsent: index % 4 !== 0,
      },
    });
    const scenario = scenarioFor(index);
    const encounter = await prisma.encounter.create({
      data: {
        patientId: patient.id,
        doctorId,
        visitDate,
        type: index % 17 === 0 ? "EMERGENCY" : "OUTPATIENT",
        chiefComplaint: scenario.complaint || complaints[index % complaints.length],
        temperature: scenario.vitals?.temperature ?? 36.8,
        heartRate: scenario.vitals?.heartRate ?? 78,
        respiratoryRate: scenario.vitals?.respiratoryRate ?? 16,
        bloodPressure: scenario.vitals?.bloodPressure ?? "120/70",
        oxygenSaturation: scenario.vitals?.oxygenSaturation ?? 98,
        weightKg: scenario.vitals?.weightKg ?? (age.years < 12 ? 18 + age.years : 70),
        heightCm: age.years < 12 ? 80 + age.years * 6 : 165,
        assessment: scenario.assessment,
        plan: scenario.plan,
      },
    });
    const code = assigned.code ?? scenario.code ?? codes[index % codes.length];
    await prisma.diagnosis.create({
      data: { encounterId: encounter.id, code, createdAt: visitDate },
    });
    if (index === 6) {
      await prisma.diagnosis.create({
        data: { encounterId: encounter.id, code: "I10", createdAt: visitDate },
      });
    }
    if (scenario.allergy) {
      await prisma.allergy.create({
        data: {
          patientId: patient.id,
          allergen: scenario.allergy.allergen,
          type: scenario.allergy.type,
          reaction: scenario.allergy.reaction,
          severity: scenario.allergy.severity,
        },
      });
    } else if (index % 5 === 0) {
      await prisma.allergy.create({
        data: {
          patientId: patient.id,
          allergen: index % 10 === 0 ? "Peanuts" : "Dust",
          type: index % 10 === 0 ? "FOOD" : "ENVIRONMENTAL",
          reaction: "Rash",
          severity: "MILD",
        },
      });
    }
    if (scenario.immunizations !== "none") {
      await prisma.immunization.create({
        data: {
          patientId: patient.id,
          vaccine: "Hepatitis B",
          date: utcDaysAgo(400),
          doseNumber: 1,
        },
      });
    }
    if (scenario.medication) {
      await prisma.medication.create({
        data: {
          patientId: patient.id,
          drug: scenario.medication,
          dose: "as charted",
          route: "Oral",
          frequency: "Once daily",
          startDate: visitDate,
          status: "ACTIVE",
        },
      });
    }
    if (index % 4 === 0) {
      await prisma.problem.create({
        data: { patientId: patient.id, name: code.startsWith("E11") ? "Type 2 diabetes" : "Follow-up problem", status: "ACTIVE" },
      });
    }
    built.push({
      id: patient.id,
      mrn: patient.mrn,
      sex,
      dateOfBirth: patient.dateOfBirth,
      governorate: place.governorate,
      city: place.city,
      encounterId: encounter.id,
      visitDate,
    });
  }
  return built;
}

function ageFor(index: number) {
  if (index === 2) return { years: 6, month: 3, day: 10 };
  if (index === 5) return { years: 4, month: 2, day: 8 };
  if (index === 21) return { years: 72, month: 5, day: 2 };
  if (index === 0 || index === 1 || index === 3 || index === 4 || index === 6 || index === 7) {
    return { years: 28 + index, month: 4, day: 12 };
  }
  if (index % 11 === 0) return { years: 1, month: 6, day: 12 };
  if (index % 9 === 0) return { years: 10, month: 1, day: 20 };
  if (index % 7 === 0) return { years: 68, month: 8, day: 4 };
  return { years: 18 + (index % 40), month: index % 12, day: 1 + (index % 27) };
}

type AreaPlace = { governorate: string; city: string; district: string };

function clinicCase(index: number, places: AreaPlace[]) {
  const cairo = { governorate: "Cairo", city: "Nasr City", district: "" };
  const gharbia = { governorate: "Gharbia", city: "", district: "" };
  if (index >= 8 && index <= 13) {
    return { place: cairo, code: "A09", visit: index === 13 ? 20 : index - 7 };
  }
  if (index === 14) return { place: gharbia, code: "J18.9", visit: 2 };
  if (index === 46) return { place: gharbia, code: "J18.9", visit: 18 };
  if (index === 47) return { place: gharbia, code: "J18.9", visit: 25 };
  const scattered: Record<number, { place: AreaPlace; code: string; visit: number }> = {
    40: { place: { governorate: "Minya", city: "", district: "" }, code: "A15.0", visit: 10 },
    41: { place: { governorate: "Alexandria", city: "Montaza", district: "" }, code: "B16.9", visit: 12 },
    42: { place: { governorate: "Dakahlia", city: "Mansoura", district: "" }, code: "B18.1", visit: 14 },
    43: { place: { governorate: "Aswan", city: "", district: "" }, code: "B20", visit: 16 },
    44: { place: { governorate: "Asyut", city: "", district: "" }, code: "B54", visit: 18 },
    45: { place: { governorate: "Giza", city: "Dokki", district: "" }, code: "A37.90", visit: 22 },
  };
  const extra = scattered[index];
  if (extra) return extra;
  const visit = index === 3 ? 1 : index === 4 ? 0 : index === 6 ? 30 : index === 7 ? 3 : 1 + (index % 40);
  return { place: places[index % places.length], code: null as string | null, visit };
}

function scenarioFor(index: number) {
  if (index === 0) {
    return {
      complaint: "CDSS demo: recorded penicillin allergy",
      code: "J06.9",
      assessment: "Upper respiratory infection. Penicillin allergy is on the chart.",
      plan: "Avoid penicillin antibiotics.",
      allergy: { allergen: "penicillin", type: "DRUG" as const, reaction: "Rash and wheeze", severity: "SEVERE" as const },
      immunizations: "recorded" as const,
      medication: "",
      vitals: null,
    };
  }
  if (index === 1) {
    return {
      complaint: "CDSS demo: takes warfarin",
      code: "I48.91",
      assessment: "Anticoagulated. A new pain medicine needs an interaction check.",
      plan: "Continue warfarin.",
      allergy: null,
      immunizations: "recorded" as const,
      medication: "Warfarin",
      vitals: null,
    };
  }
  if (index === 2) {
    return {
      complaint: "CDSS demo: child with a high paracetamol dose to check",
      code: "R50.9",
      assessment: "Fever. Weight is recorded so the dose limit can be checked.",
      plan: "Check the milligram dose against the weight.",
      allergy: null,
      immunizations: "recorded" as const,
      medication: "",
      vitals: { temperature: 38.2, heartRate: 110, respiratoryRate: 22, bloodPressure: "100/60", oxygenSaturation: 98, weightKg: 20 },
    };
  }
  if (index === 3) {
    return {
      complaint: "CDSS demo: critical white cell count",
      code: "R50.9",
      assessment: "Fever with a critical lab result.",
      plan: "Review the white cell count.",
      allergy: null,
      immunizations: "recorded" as const,
      medication: "",
      vitals: null,
    };
  }
  if (index === 4) {
    return {
      complaint: "CDSS demo: abnormal vital signs",
      code: "R50.9",
      assessment: "Unwell, with an early warning score above the threshold.",
      plan: "Increase monitoring.",
      allergy: null,
      immunizations: "recorded" as const,
      medication: "",
      vitals: { temperature: 39.2, heartRate: 130, respiratoryRate: 30, bloodPressure: "88/50", oxygenSaturation: 90, weightKg: 70 },
    };
  }
  if (index === 5) {
    return {
      complaint: "CDSS demo: childhood vaccines not recorded",
      code: "Z23",
      assessment: "Well child. The immunization list is empty.",
      plan: "Offer overdue vaccines.",
      allergy: null,
      immunizations: "none" as const,
      medication: "",
      vitals: { temperature: 36.6, heartRate: 100, respiratoryRate: 22, bloodPressure: "100/60", oxygenSaturation: 99, weightKg: 16 },
    };
  }
  if (index === 6) {
    return {
      complaint: "CDSS demo: diabetes without a recent HbA1c",
      code: "E11.9",
      assessment: "Type 2 diabetes. No HbA1c on this chart.",
      plan: "Order HbA1c.",
      allergy: null,
      immunizations: "recorded" as const,
      medication: "Metformin",
      vitals: null,
    };
  }
  if (index === 7) {
    return {
      complaint: "CDSS demo: asthma guideline",
      code: "J45.909",
      assessment: "Asthma. Open this encounter for the guideline card.",
      plan: "Review the reliever and the action plan.",
      allergy: null,
      immunizations: "recorded" as const,
      medication: "Salbutamol",
      vitals: null,
    };
  }
  if (index >= 8 && index <= 13) {
    return {
      complaint: "Loose stools",
      code: "A09",
      assessment: "Infectious gastroenteritis.",
      plan: "Fluids and review.",
      allergy: null,
      immunizations: "recorded" as const,
      medication: "",
      vitals: null,
    };
  }
  if (index === 14) {
    return {
      complaint: "Cough and fever",
      code: "J18.9",
      assessment: "Pneumonia. No white cell count ordered yet.",
      plan: "Consider a chest image and a blood count.",
      allergy: null,
      immunizations: "recorded" as const,
      medication: "",
      vitals: null,
    };
  }
  return {
    complaint: "",
    code: null as string | null,
    assessment: "Stable on review.",
    plan: "Follow up as needed.",
    allergy: null,
    immunizations: index === 21 ? ("recorded" as const) : ("recorded" as const),
    medication: index % 6 === 0 ? "Omeprazole" : "",
    vitals: null,
  };
}

async function seedAppointments(
  prisma: PrismaClient,
  doctorId: string,
  departmentId: string,
  patients: BuiltPatient[],
) {
  const rows: {
    patientId: string;
    doctorId: string;
    departmentId: string;
    startsAt: Date;
    endsAt: Date;
    status: AppointmentStatus;
    slotKey: string | null;
  }[] = [];
  for (let offset = -90; offset <= 14; offset += 1) {
    for (let slot = 0; slot < 4; slot += 1) {
      const startsAt = localSlot(offset, slot * 20);
      const endsAt = new Date(startsAt.getTime() + 20 * 60 * 1000);
      const status = appointmentStatus(offset, slot);
      const patient = patients[(Math.abs(offset) * 4 + slot) % patients.length];
      rows.push({
        patientId: patient.id,
        doctorId,
        departmentId,
        startsAt,
        endsAt,
        status,
        slotKey: status === "CANCELLED" || status === "NO_SHOW" ? null : `${doctorId}|${startsAt.toISOString()}`,
      });
    }
  }
  await prisma.appointment.createMany({ data: rows });
}

function appointmentStatus(offset: number, slot: number): AppointmentStatus {
  if (offset > 0) return "BOOKED";
  if (offset === 0) return (["BOOKED", "CHECKED_IN", "IN_CONSULTATION", "BOOKED"] as const)[slot];
  if (slot === 0 && offset % 11 === 0) return "NO_SHOW";
  if (slot === 1 && offset % 13 === 0) return "CANCELLED";
  return "COMPLETED";
}

async function seedAdmissions(prisma: PrismaClient, doctorId: string, patients: BuiltPatient[]) {
  const beds = await prisma.bed.findMany({ orderBy: [{ wardId: "asc" }, { number: "asc" }] });
  if (beds.length < 6) {
    throw new Error("The ward beds are missing.");
  }
  for (let index = 0; index < 4; index += 1) {
    const patient = patients[22 + index];
    const admittedAt = utcDaysAgo(index);
    const encounter = await prisma.encounter.create({
      data: {
        patientId: patient.id,
        doctorId,
        visitDate: admittedAt,
        type: "INPATIENT",
        chiefComplaint: "Admitted for inpatient care",
      },
    });
    const admission = await prisma.admission.create({
      data: {
        patientId: patient.id,
        doctorId,
        diagnosis: "Pneumonia",
        bedId: beds[index].id,
        encounterId: encounter.id,
        status: "ADMITTED",
        activeKey: patient.id,
        admittedAt,
        stays: { create: { bedId: beds[index].id, startedAt: admittedAt } },
      },
    });
    await prisma.bed.update({ where: { id: beds[index].id }, data: { status: "OCCUPIED" } });
    void admission;
  }
  for (let index = 0; index < 16; index += 1) {
    const patient = patients[26 + index];
    const bed = beds[4 + (index % 2)];
    const endDays = 1 + Math.floor(index / 2) * 2;
    const admittedAt = utcDaysAgo(endDays + 1);
    const dischargedAt = utcDaysAgo(endDays);
    const encounter = await prisma.encounter.create({
      data: {
        patientId: patient.id,
        doctorId,
        visitDate: admittedAt,
        type: "INPATIENT",
        chiefComplaint: "Previous inpatient stay",
      },
    });
    await prisma.admission.create({
      data: {
        patientId: patient.id,
        doctorId,
        diagnosis: "Gastroenteritis",
        dischargeDiagnosis: "Recovered",
        treatmentGiven: "Fluids",
        followUp: "Clinic in one week",
        bedId: bed.id,
        encounterId: encounter.id,
        status: "DISCHARGED",
        admittedAt,
        dischargedAt,
        stays: {
          create: { bedId: bed.id, startedAt: admittedAt, endedAt: dischargedAt },
        },
      },
    });
  }
}

async function seedClinicalOrders(
  prisma: PrismaClient,
  actors: {
    doctorId: string;
    nurseId: string;
    labTechId: string;
    pathologistId: string;
    radiologistId: string;
    pharmacistId: string;
    patients: BuiltPatient[];
  },
) {
  const [wbc, hba1c, creat, chest, amox, aspirin, paracetamol, warfarinDrug] = await Promise.all([
    prisma.labTest.findUniqueOrThrow({ where: { code: "WBC" } }),
    prisma.labTest.findUniqueOrThrow({ where: { code: "HBA1C" } }),
    prisma.labTest.findUniqueOrThrow({ where: { code: "CREAT" } }),
    prisma.radiologyExam.findUniqueOrThrow({ where: { modality_name: { modality: "XRAY", name: "Chest" } } }),
    prisma.formularyDrug.findFirstOrThrow({ where: { genericName: "Amoxicillin" } }),
    prisma.formularyDrug.findFirstOrThrow({ where: { genericName: "Aspirin" } }),
    prisma.formularyDrug.findFirstOrThrow({ where: { genericName: "Paracetamol" } }),
    prisma.formularyDrug.findFirstOrThrow({ where: { genericName: "Warfarin" } }),
  ]);
  const room = await prisma.modalityRoom.findFirstOrThrow({ where: { modality: "XRAY" } });
  let accession = 1;

  async function labOrder(input: {
    patient: BuiltPatient;
    testId: string;
    status: "ORDERED" | "IN_PROGRESS" | "COMPLETED";
    priority?: "ROUTINE" | "URGENT" | "STAT";
    value?: number;
    low?: number;
    high?: number;
    unit?: string;
    flag?: "NORMAL" | "HIGH" | "LOW" | "CRITICAL_HIGH";
    release?: boolean;
    verify?: boolean;
    orderedAt?: Date;
  }) {
    const orderedAt = input.orderedAt ?? new Date(input.patient.visitDate.getTime() + 2 * 60 * 60 * 1000);
    const order = await prisma.order.create({
      data: {
        patientId: input.patient.id,
        encounterId: input.patient.encounterId,
        orderedById: actors.doctorId,
        type: "LAB",
        priority: input.priority ?? "ROUTINE",
        status: input.status,
        labTestId: input.testId,
        orderedAt,
      },
    });
    if (input.status === "ORDERED") {
      return order;
    }
    const specimen = await prisma.specimen.create({
      data: {
        accessionNumber: `ACC-${String(accession).padStart(6, "0")}`,
        orderId: order.id,
        collectedAt: new Date(orderedAt.getTime() + 30 * 60 * 1000),
        collectedById: actors.labTechId,
      },
    });
    accession += 1;
    if (input.value === undefined) {
      return order;
    }
    const releasedAt = input.release ? new Date(orderedAt.getTime() + 3 * 60 * 60 * 1000) : null;
    await prisma.labResult.create({
      data: {
        orderId: order.id,
        specimenId: specimen.id,
        value: input.value,
        unit: input.unit ?? "10^9/L",
        referenceLow: input.low ?? 4,
        referenceHigh: input.high ?? 11,
        flag: input.flag ?? "NORMAL",
        enteredById: actors.labTechId,
        enteredAt: new Date(orderedAt.getTime() + 2 * 60 * 60 * 1000),
        verifiedById: input.verify || input.release ? actors.pathologistId : null,
        verifiedAt: input.verify || input.release ? releasedAt ?? new Date(orderedAt.getTime() + 3 * 60 * 60 * 1000) : null,
        releasedAt,
        turnaroundMinutes: input.release ? 180 : null,
      },
    });
    if (input.flag === "CRITICAL_HIGH" && releasedAt) {
      await prisma.notification.create({
        data: {
          userId: actors.doctorId,
          orderId: order.id,
          kind: "CRITICAL_LAB",
          body: `${input.patient.mrn} white blood cells critical high`,
        },
      });
    }
    return order;
  }

  await labOrder({
    patient: actors.patients[3],
    testId: wbc.id,
    status: "COMPLETED",
    priority: "STAT",
    value: 28,
    flag: "CRITICAL_HIGH",
    release: true,
    verify: true,
  });
  for (let index = 15; index < 23; index += 1) {
    const whiteCells = index % 2 === 0;
    const high = index === 16;
    const low = index === 17;
    await labOrder({
      patient: actors.patients[index],
      testId: whiteCells ? wbc.id : creat.id,
      status: "COMPLETED",
      value: high ? 14 : low ? 50 : whiteCells ? 8 : 90,
      unit: whiteCells ? "10^9/L" : "umol/L",
      low: whiteCells ? 4 : 60,
      high: whiteCells ? 11 : 110,
      flag: high ? "HIGH" : low ? "LOW" : "NORMAL",
      release: true,
      verify: true,
      orderedAt: utcDaysAgo(index % 4),
    });
  }
  await labOrder({ patient: actors.patients[24], testId: wbc.id, status: "IN_PROGRESS", value: 9, flag: "NORMAL" });
  await labOrder({ patient: actors.patients[25], testId: hba1c.id, status: "IN_PROGRESS" });
  await labOrder({ patient: actors.patients[30], testId: wbc.id, status: "ORDERED", priority: "STAT" });
  await labOrder({ patient: actors.patients[31], testId: creat.id, status: "ORDERED" });

  async function imaging(input: {
    patient: BuiltPatient;
    status: "ORDERED" | "SCHEDULED" | "SCANNED" | "REPORTED" | "DELIVERED";
    image?: { red: number; green: number; blue: number };
    notify?: boolean;
    orderedAt?: Date;
  }) {
    const orderedAt = input.orderedAt ?? new Date(input.patient.visitDate.getTime() + 60 * 60 * 1000);
    const order = await prisma.order.create({
      data: {
        patientId: input.patient.id,
        encounterId: input.patient.encounterId,
        orderedById: actors.doctorId,
        type: "RADIOLOGY",
        priority: "ROUTINE",
        status: input.status === "DELIVERED" ? "COMPLETED" : input.status === "ORDERED" ? "ORDERED" : "IN_PROGRESS",
        radiologyExamId: chest.id,
        orderedAt,
      },
    });
    if (input.status === "ORDERED") {
      return;
    }
    const study = await prisma.radiologyStudy.create({
      data: {
        orderId: order.id,
        roomId: room.id,
        status:
          input.status === "DELIVERED"
            ? "DELIVERED"
            : input.status === "REPORTED"
              ? "REPORTED"
              : input.status === "SCANNED"
                ? "SCANNED"
                : "SCHEDULED",
        scheduledStart: new Date(orderedAt.getTime() + 60 * 60 * 1000),
        scheduledEnd: new Date(orderedAt.getTime() + 80 * 60 * 1000),
        scheduledById: actors.radiologistId,
        arrivedAt: input.status === "SCHEDULED" ? null : orderedAt,
        scannedAt:
          input.status === "SCHEDULED" || input.status === "ORDERED"
            ? null
            : new Date(orderedAt.getTime() + 90 * 60 * 1000),
        deliveredAt: input.status === "DELIVERED" ? new Date(orderedAt.getTime() + 4 * 60 * 60 * 1000) : null,
        pacsKey: input.image ? `demo-chest-${input.patient.mrn}` : null,
      },
    });
    if (input.status === "DELIVERED" || input.status === "REPORTED") {
      await prisma.radiologyReport.create({
        data: {
          studyId: study.id,
          technique: "Chest radiograph, frontal projection.",
          findings: "The lungs are clear. The heart size is normal.",
          impression: "No acute cardiopulmonary finding.",
          state: input.status === "DELIVERED" ? "FINAL" : "DRAFT",
          authoredById: actors.radiologistId,
          authoredAt: new Date(orderedAt.getTime() + 3 * 60 * 60 * 1000),
          signedById: input.status === "DELIVERED" ? actors.radiologistId : null,
          signedAt: input.status === "DELIVERED" ? new Date(orderedAt.getTime() + 4 * 60 * 60 * 1000) : null,
        },
      });
    }
    if (input.status === "DELIVERED" && input.notify) {
      await prisma.notification.create({
        data: {
          userId: actors.doctorId,
          orderId: order.id,
          kind: "RADIOLOGY_REPORT",
          body: `${input.patient.mrn} chest radiograph is signed`,
        },
      });
    }
    if (!input.image) {
      return;
    }
    const pacs = await prisma.pacsStudy.create({
      data: {
        studyInstanceUid: `1.2.826.0.1.3680043.10.543.${input.patient.mrn}`,
        patientId: input.patient.id,
        radiologyStudyId: study.id,
        modality: "XRAY",
        bodyPart: "Chest",
        studyDate: input.patient.visitDate,
        seriesCount: 1,
        imageCount: 1,
        uploadedById: actors.radiologistId,
        series: {
          create: {
            seriesInstanceUid: `1.2.826.0.1.3680043.10.543.${input.patient.mrn}.1`,
            seriesNumber: 1,
            imageCount: 1,
            images: {
              create: {
                sopInstanceUid: `1.2.826.0.1.3680043.10.543.${input.patient.mrn}.1.1`,
                instanceNumber: 1,
                storagePath: "pending",
                media: "PNG",
              },
            },
          },
        },
      },
      include: { series: { include: { images: true } } },
    });
    const image = pacs.series[0]?.images[0];
    if (!image) {
      return;
    }
    const storagePath = `${pacs.id}/${image.id}.png`;
    await prisma.pacsImage.update({ where: { id: image.id }, data: { storagePath } });
    await writePacsFile(storagePath, samplePng(input.image.red, input.image.green, input.image.blue));
  }

  const recentImage = utcDaysAgo(2);
  await imaging({
    patient: actors.patients[16],
    status: "DELIVERED",
    notify: true,
    orderedAt: recentImage,
    image: { red: 40, green: 48, blue: 56 },
  });
  await imaging({ patient: actors.patients[17], status: "DELIVERED", orderedAt: recentImage, image: { red: 56, green: 60, blue: 68 } });
  await imaging({ patient: actors.patients[18], status: "DELIVERED", orderedAt: recentImage, image: { red: 32, green: 40, blue: 48 } });
  await imaging({ patient: actors.patients[19], status: "DELIVERED", orderedAt: recentImage });
  await imaging({ patient: actors.patients[20], status: "REPORTED" });
  await imaging({ patient: actors.patients[32], status: "SCANNED" });
  await imaging({ patient: actors.patients[33], status: "SCHEDULED" });
  await imaging({ patient: actors.patients[34], status: "ORDERED" });

  async function medicationOrder(input: {
    patient: BuiltPatient;
    name: string;
    dose: string;
    drugId: string;
    status: "ORDERED" | "COMPLETED" | "CANCELLED";
    fill?: "DISPENSED" | "REJECTED";
  }) {
    const order = await prisma.order.create({
      data: {
        patientId: input.patient.id,
        encounterId: input.patient.encounterId,
        orderedById: actors.doctorId,
        type: "MEDICATION",
        priority: "ROUTINE",
        status: input.status,
        medicationName: input.name,
        dose: input.dose,
        route: "Oral",
        frequency: "Once daily",
        formularyDrugId: input.drugId,
        orderedAt: new Date(input.patient.visitDate.getTime() + 3 * 60 * 60 * 1000),
      },
    });
    if (input.fill === "DISPENSED") {
      await prisma.pharmacyFill.create({
        data: {
          orderId: order.id,
          drugId: input.drugId,
          status: "DISPENSED",
          quantity: 10,
          verifiedById: actors.pharmacistId,
          verifiedAt: utcDaysAgo(2),
          dispensedById: actors.pharmacistId,
          dispensedAt: utcDaysAgo(2),
        },
      });
    }
    if (input.fill === "REJECTED") {
      await prisma.pharmacyFill.create({
        data: {
          orderId: order.id,
          drugId: input.drugId,
          status: "REJECTED",
          verifiedById: actors.pharmacistId,
          verifiedAt: utcDaysAgo(1),
          rejectedById: actors.pharmacistId,
          rejectedAt: utcDaysAgo(1),
          rejectReason: "The chart already has an interacting medicine.",
        },
      });
    }
    return order;
  }

  await medicationOrder({
    patient: actors.patients[0],
    name: "Amoxicillin",
    dose: "500 mg",
    drugId: amox.id,
    status: "ORDERED",
  });
  await medicationOrder({
    patient: actors.patients[1],
    name: "Aspirin",
    dose: "81 mg",
    drugId: aspirin.id,
    status: "ORDERED",
  });
  await medicationOrder({
    patient: actors.patients[2],
    name: "Paracetamol",
    dose: "2000 mg",
    drugId: paracetamol.id,
    status: "ORDERED",
  });

  const admitted = await prisma.admission.findFirst({
    where: { status: "ADMITTED" },
    select: { patientId: true, encounterId: true, id: true },
  });
  if (admitted) {
    const inpatient = actors.patients.find((patient) => patient.id === admitted.patientId);
    if (inpatient) {
      const order = await prisma.order.create({
        data: {
          patientId: admitted.patientId,
          encounterId: admitted.encounterId,
          orderedById: actors.doctorId,
          type: "MEDICATION",
          priority: "ROUTINE",
          status: "COMPLETED",
          medicationName: "Paracetamol",
          dose: "500 mg",
          route: "Oral",
          frequency: "Every 8 hours",
          formularyDrugId: paracetamol.id,
          orderedAt: utcDaysAgo(1),
          pharmacyFill: {
            create: {
              drugId: paracetamol.id,
              status: "DISPENSED",
              quantity: 8,
              verifiedById: actors.pharmacistId,
              verifiedAt: utcDaysAgo(1),
              dispensedById: actors.pharmacistId,
              dispensedAt: utcDaysAgo(1),
            },
          },
        },
      });
      const now = new Date();
      await prisma.marDose.createMany({
        data: [
          { orderId: order.id, scheduledAt: new Date(now.getTime() - 8 * 60 * 60 * 1000), givenAt: new Date(now.getTime() - 8 * 60 * 60 * 1000), givenById: actors.nurseId },
          { orderId: order.id, scheduledAt: new Date(now.getTime() - 3 * 60 * 60 * 1000) },
          { orderId: order.id, scheduledAt: new Date(now.getTime() + 5 * 60 * 60 * 1000) },
        ],
      });
    }
  }

  await medicationOrder({
    patient: actors.patients[35],
    name: "Warfarin",
    dose: "5 mg",
    drugId: warfarinDrug.id,
    status: "CANCELLED",
    fill: "REJECTED",
  });
}

async function seedInvoices(prisma: PrismaClient, accountantId: string, patients: BuiltPatient[]) {
  const payer = await prisma.payer.findUniqueOrThrow({ where: { name: "National Health Fund" } });
  const gulf = await prisma.payer.findUniqueOrThrow({ where: { name: "Gulf Insurance" } });
  const plans: {
    patient: BuiltPatient;
    number: string;
    amount: number;
    payerId?: string;
    coverage?: number;
    pay?: number;
    refund?: number;
    claim?: "DRAFT" | "SUBMITTED" | "APPROVED" | "REJECTED" | "PAID";
    today?: boolean;
  }[] = [
    { patient: patients[10], number: "INV-000001", amount: 40, pay: 40, today: true },
    { patient: patients[11], number: "INV-000002", amount: 80, pay: 30, today: true },
    { patient: patients[12], number: "INV-000003", amount: 40, pay: 40, refund: 10 },
    { patient: patients[13], number: "INV-000004", amount: 100, payerId: payer.id, coverage: 80, claim: "DRAFT" },
    { patient: patients[36], number: "INV-000005", amount: 100, payerId: payer.id, coverage: 80, claim: "SUBMITTED" },
    { patient: patients[37], number: "INV-000006", amount: 100, payerId: gulf.id, coverage: 70, claim: "APPROVED", pay: 30 },
    { patient: patients[38], number: "INV-000007", amount: 100, payerId: payer.id, coverage: 80, claim: "REJECTED" },
    { patient: patients[39], number: "INV-000008", amount: 100, payerId: gulf.id, coverage: 70, claim: "PAID", pay: 30 },
  ];
  let receipt = 1;
  for (const plan of plans) {
    const createdAt = plan.today ? new Date() : utcDaysAgo(5);
    const charge = await prisma.charge.create({
      data: {
        patientId: plan.patient.id,
        encounterId: plan.patient.encounterId,
        serviceCode: "CONSULT",
        category: "CONSULTATION",
        description: "Consultation",
        quantity: 1,
        unitAmount: plan.amount,
        amount: plan.amount,
        departmentName: "Emergency Medicine",
        createdAt,
      },
    });
    const insurerAmount = plan.coverage ? Math.round(plan.amount * plan.coverage) / 100 : 0;
    const patientShare = Math.round((plan.amount - insurerAmount) * 100) / 100;
    const invoice = await prisma.invoice.create({
      data: {
        number: plan.number,
        patientId: plan.patient.id,
        kind: "VISIT",
        encounterId: plan.patient.encounterId,
        payerId: plan.payerId ?? null,
        createdAt,
        lines: { create: { chargeId: charge.id, description: "Consultation", amount: plan.amount } },
      },
    });
    if (plan.claim) {
      await prisma.insuranceClaim.create({
        data: {
          invoiceId: invoice.id,
          payerId: plan.payerId ?? payer.id,
          status: plan.claim,
          rejectionReason: plan.claim === "REJECTED" ? "The policy was not active on the visit date." : "",
          insurerAmount: plan.claim === "DRAFT" ? 0 : insurerAmount,
          patientShare: plan.claim === "DRAFT" ? 0 : patientShare,
        },
      });
    }
    if (plan.pay) {
      await prisma.payment.create({
        data: {
          invoiceId: invoice.id,
          amount: plan.pay,
          method: receipt % 2 === 0 ? "CARD" : "CASH",
          kind: "PAYMENT",
          receiptNumber: `RCT-${String(receipt).padStart(6, "0")}`,
          createdById: accountantId,
          createdAt,
        },
      });
      receipt += 1;
    }
    if (plan.refund) {
      await prisma.payment.create({
        data: {
          invoiceId: invoice.id,
          amount: plan.refund,
          method: "CASH",
          kind: "REFUND",
          receiptNumber: `RCT-${String(receipt).padStart(6, "0")}`,
          createdById: accountantId,
          createdAt,
        },
      });
      receipt += 1;
    }
  }
}

async function seedCaseReports(prisma: PrismaClient) {
  const diagnoses = await prisma.diagnosis.findMany({
    where: { deletedAt: null },
    include: {
      encounter: {
        select: {
          visitDate: true,
          patient: { select: { dateOfBirth: true, sex: true, governorate: true, city: true, district: true } },
        },
      },
    },
  });
  for (const diagnosis of diagnoses) {
    const disease = diseaseFor(diagnosis.code);
    if (!disease) {
      continue;
    }
    const patient = diagnosis.encounter.patient;
    await prisma.caseReport.create({
      data: {
        diagnosisId: diagnosis.id,
        disease: disease.name,
        code: diagnosis.code,
        sex: patient.sex,
        ageGroup: ageGroupFor(patient.dateOfBirth, diagnosis.encounter.visitDate),
        governorate: patient.governorate,
        city: patient.city,
        district: patient.district,
        occurredOn: diagnosis.encounter.visitDate,
      },
    });
  }
}

async function seedJourney(prisma: PrismaClient, doctorId: string, nurseId: string, accountantId: string) {
  const visits = await prisma.appointment.findMany({
    where: { status: "COMPLETED" },
    orderBy: { startsAt: "desc" },
    take: 6,
    select: { id: true, patientId: true },
  });
  for (const visit of visits) {
    const steps = [
      ["", "registered", nurseId],
      ["registered", "booked", nurseId],
      ["booked", "checked_in", nurseId],
      ["checked_in", "consult", doctorId],
      ["consult", "billing", accountantId],
      ["billing", "payment", accountantId],
    ] as const;
    let at = utcDaysAgo(2);
    for (const [fromStatus, toStatus, userId] of steps) {
      at = new Date(at.getTime() + 30 * 60 * 1000);
      await prisma.workflowEvent.create({
        data: { workflow: "outpatient", subjectId: visit.id, fromStatus, toStatus, userId, at },
      });
    }
    void visit.patientId;
  }

  const sample = visits[0];
  if (!sample) {
    return;
  }
  await prisma.externalRecord.create({
    data: {
      patientId: sample.patientId,
      facilityName: "Nile Clinic",
      resourceType: "Observation",
      externalId: "demo-glucose-1",
      occurredAt: utcDaysAgo(60),
      summary: "Fasting glucose 5.4 mmol/L",
      payload: { resourceType: "Observation", status: "final", code: { text: "Fasting glucose" } },
    },
  });
}
