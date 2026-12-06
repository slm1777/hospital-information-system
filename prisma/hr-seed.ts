import type { PrismaClient } from "@prisma/client";
import { addDays, startOfWeek, todayStamp } from "../src/app/(workspace)/(modules)/hr/dates";

const staff = [
  { email: "admin@hospital.test", jobTitle: "Hospital Administrator", basicSalary: 1800, allowances: 200 },
  { email: "doctor@hospital.test", jobTitle: "Attending Doctor", basicSalary: 2000, allowances: 200, license: "LIC-DOC-1", licenseDays: 400 },
  { email: "nurse@hospital.test", jobTitle: "Ward Nurse", basicSalary: 1200, allowances: 100, license: "LIC-NUR-1", licenseDays: 20 },
  { email: "lab@hospital.test", jobTitle: "Laboratory Technologist", basicSalary: 1100, allowances: 50 },
  { email: "pathologist@hospital.test", jobTitle: "Pathologist", basicSalary: 1900, allowances: 150 },
  { email: "radiologist@hospital.test", jobTitle: "Staff Radiologist", basicSalary: 1900, allowances: 150 },
  { email: "pharmacist@hospital.test", jobTitle: "Staff Pharmacist", basicSalary: 1400, allowances: 100 },
  { email: "receptionist@hospital.test", jobTitle: "Front Desk Receptionist", basicSalary: 900, allowances: 50 },
  { email: "accountant@hospital.test", jobTitle: "Hospital Accountant", basicSalary: 1300, allowances: 100 },
  { email: "hr@hospital.test", jobTitle: "HR Officer", basicSalary: 1300, allowances: 100 },
  { email: "inventory@hospital.test", jobTitle: "Inventory Manager", basicSalary: 1300, allowances: 100 },
] as const;

const heads: Record<string, string> = {
  "Emergency Medicine": "doctor@hospital.test",
  Nursing: "nurse@hospital.test",
  Laboratory: "pathologist@hospital.test",
  Radiology: "radiologist@hospital.test",
  Pharmacy: "pharmacist@hospital.test",
  Reception: "receptionist@hospital.test",
  Finance: "accountant@hospital.test",
  "Human Resources": "hr@hospital.test",
  "Supply Chain": "inventory@hospital.test",
  Administration: "admin@hospital.test",
};

export async function seedHr(prisma: PrismaClient) {
  const today = todayStamp();
  let sequence = 1;
  for (const entry of staff) {
    const user = await prisma.user.findUnique({ where: { email: entry.email } });
    if (!user) {
      continue;
    }
    const existing = await prisma.employee.findUnique({ where: { userId: user.id } });
    if (!existing) {
      const license = "license" in entry ? entry.license : "";
      const licenseDays = "licenseDays" in entry ? entry.licenseDays : null;
      await prisma.employee.create({
        data: {
          staffNumber: `EMP-${String(sequence).padStart(6, "0")}`,
          userId: user.id,
          fullName: user.name,
          jobTitle: entry.jobTitle,
          departmentId: user.departmentId,
          hireDate: new Date(Date.UTC(2020, 0, 1)),
          contractType: "PERMANENT",
          basicSalary: entry.basicSalary,
          allowances: entry.allowances,
          licenseNumber: license,
          licenseExpiry: licenseDays === null ? null : addDays(today, licenseDays),
        },
      });
    }
    sequence += 1;
  }

  for (const [departmentName, email] of Object.entries(heads)) {
    const [department, user] = await Promise.all([
      prisma.department.findUnique({ where: { name: departmentName } }),
      prisma.user.findUnique({ where: { email } }),
    ]);
    if (department && user && !department.headUserId) {
      await prisma.department.update({ where: { id: department.id }, data: { headUserId: user.id } });
    }
  }

  const course = await prisma.course.upsert({
    where: { name: "CPR/BLS" },
    update: {},
    create: { name: "CPR/BLS", mandatory: true },
  });
  const doctor = await prisma.employee.findFirst({ where: { user: { email: "doctor@hospital.test" } } });
  const nurse = await prisma.employee.findFirst({ where: { user: { email: "nurse@hospital.test" } } });
  if (doctor && !(await prisma.trainingRecord.findFirst({ where: { employeeId: doctor.id, courseId: course.id } }))) {
    await prisma.trainingRecord.create({
      data: { employeeId: doctor.id, courseId: course.id, attendedOn: addDays(today, -350), certificate: "CPR", expiresOn: addDays(today, 15) },
    });
  }
  if (nurse && !(await prisma.trainingRecord.findFirst({ where: { employeeId: nurse.id, courseId: course.id } }))) {
    await prisma.trainingRecord.create({
      data: { employeeId: nurse.id, courseId: course.id, attendedOn: today, certificate: "CPR", expiresOn: addDays(today, 400) },
    });
  }

  if (nurse) {
    const monday = startOfWeek(today);
    for (const slot of ["MORNING", "EVENING"] as const) {
      const existing = await prisma.shift.findUnique({
        where: { employeeId_date_slot: { employeeId: nurse.id, date: monday, slot } },
      });
      if (!existing) {
        await prisma.shift.create({ data: { employeeId: nurse.id, departmentId: nurse.departmentId, date: monday, slot } });
      }
    }
  }

  const nursing = await prisma.department.findUnique({ where: { name: "Nursing" } });
  if (nursing) {
    let posting = await prisma.jobPosting.findFirst({ where: { title: "Ward Nurse", departmentId: nursing.id } });
    if (!posting) {
      posting = await prisma.jobPosting.create({
        data: { title: "Ward Nurse", departmentId: nursing.id, description: "Ward nursing post.", status: "OPEN" },
      });
    }
    const applicant = await prisma.applicant.findUnique({
      where: { postingId_email: { postingId: posting.id, email: "course.applicant@hospital.test" } },
    });
    if (!applicant) {
      await prisma.applicant.create({
        data: { postingId: posting.id, fullName: "Course Applicant", email: "course.applicant@hospital.test", stage: "INTERVIEW" },
      });
    }
  }
}
