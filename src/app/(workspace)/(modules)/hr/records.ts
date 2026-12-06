import { Prisma } from "@prisma/client";
import { logAction } from "@/lib/audit";
import type { AppRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { canManageHr } from "./access";
import { addDays, eachDay, formatDay, inclusiveDays, parseDay, startOfWeek, todayStamp } from "./dates";
import { isAttendance, isContract, isLeaveType, isSlot, isStage } from "./labels";
import { overtimePay, roundMoney, unpaidLeavePay } from "./money";
import { applicantFields, employeeFields, firstIssue, leaveReason, postingFields } from "./schema";

type Actor = { id: string; role: AppRole };

class HrRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "HrRuleError";
  }
}

function denied(actor: Actor) {
  if (!canManageHr(actor.role)) {
    return { error: "An HR officer manages staff records." };
  }
  return null;
}

function ruled(error: unknown) {
  if (error instanceof HrRuleError) {
    return { error: error.message };
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    return { error: "That record already exists." };
  }
  return null;
}

function needsLicense(role: string | undefined, jobTitle: string) {
  return role === "DOCTOR" || role === "NURSE" || /doctor|nurse/i.test(jobTitle);
}

async function nextStaffNumber(tx: Prisma.TransactionClient) {
  const latest = await tx.employee.findFirst({ orderBy: { staffNumber: "desc" }, select: { staffNumber: true } });
  const sequence = latest ? Number(latest.staffNumber.replace(/\D/g, "")) + 1 : 1;
  return `EMP-${String(sequence).padStart(6, "0")}`;
}

export async function listDepartments() {
  return prisma.department.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, headUserId: true } });
}

export async function listEmployees() {
  return prisma.employee.findMany({
    orderBy: { fullName: "asc" },
    include: { department: { select: { name: true } }, user: { select: { email: true, role: true } } },
  });
}

export async function getEmployee(id: string) {
  return prisma.employee.findUnique({
    where: { id },
    include: { department: true, user: { select: { id: true, email: true, role: true, name: true } } },
  });
}

export async function linkableUsers(currentUserId?: string | null) {
  const taken = await prisma.employee.findMany({
    where: { userId: { not: null } },
    select: { userId: true },
  });
  const ids = taken.map((row) => row.userId).filter((id): id is string => Boolean(id) && id !== currentUserId);
  return prisma.user.findMany({
    where: { active: true, ...(ids.length > 0 ? { id: { notIn: ids } } : {}) },
    orderBy: { name: "asc" },
    select: { id: true, name: true, email: true, role: true },
  });
}

export async function saveEmployee(
  actor: Actor,
  input: {
    id?: string;
    fullName: string;
    jobTitle: string;
    departmentId: string;
    hireDate: string;
    contractType: string;
    qualifications: string;
    licenseNumber: string;
    licenseExpiry: string;
    basicSalary: number;
    allowances: number;
    userId: string;
    active: boolean;
  },
) {
  const block = denied(actor);
  if (block) {
    return block;
  }
  const parsed = employeeFields.safeParse(input);
  if (!parsed.success) {
    return { error: firstIssue(parsed.error) };
  }
  if (!isContract(parsed.data.contractType)) {
    return { error: "Choose a contract type." };
  }
  const hireDate = parseDay(parsed.data.hireDate);
  const licenseExpiry = parsed.data.licenseExpiry ? parseDay(parsed.data.licenseExpiry) : null;
  if (!hireDate || (parsed.data.licenseExpiry && !licenseExpiry)) {
    return { error: "Enter dates as YYYY-MM-DD." };
  }
  const userId = parsed.data.userId || null;
  const linked = userId ? await prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true, active: true } }) : null;
  if (userId && (!linked || !linked.active)) {
    return { error: "Choose an active user account." };
  }
  if (needsLicense(linked?.role, parsed.data.jobTitle) && (!parsed.data.licenseNumber || !licenseExpiry)) {
    return { error: "Doctors and nurses need a license number and expiry." };
  }
  const department = await prisma.department.findUnique({ where: { id: parsed.data.departmentId }, select: { id: true } });
  if (!department) {
    return { error: "Choose a department." };
  }
  const data = {
    fullName: parsed.data.fullName,
    jobTitle: parsed.data.jobTitle,
    departmentId: department.id,
    hireDate,
    contractType: parsed.data.contractType,
    qualifications: parsed.data.qualifications,
    licenseNumber: parsed.data.licenseNumber,
    licenseExpiry,
    basicSalary: roundMoney(parsed.data.basicSalary),
    allowances: roundMoney(parsed.data.allowances),
    userId,
    active: input.active,
  };
  if (input.id) {
    const existing = await prisma.employee.findUnique({ where: { id: input.id } });
    if (!existing) {
      return { error: "This employee is no longer available." };
    }
    await prisma.employee.update({ where: { id: existing.id }, data });
    await logAction({
      userId: actor.id,
      action: "UPDATE",
      entity: "Employee",
      entityId: existing.id,
      details: { staffNumber: existing.staffNumber, departmentId: department.id },
    });
    return { ok: true as const, employeeId: existing.id };
  }
  const employee = await prisma.$transaction(async (tx) =>
    tx.employee.create({ data: { ...data, staffNumber: await nextStaffNumber(tx) } }),
  );
  await logAction({
    userId: actor.id,
    action: "CREATE",
    entity: "Employee",
    entityId: employee.id,
    details: { staffNumber: employee.staffNumber, departmentId: department.id, userId },
  });
  return { ok: true as const, employeeId: employee.id };
}

export async function addShift(actor: Actor, input: { employeeId: string; date: string; slot: string }) {
  const block = denied(actor);
  if (block) {
    return block;
  }
  if (!isSlot(input.slot)) {
    return { error: "Choose morning, evening, or night." };
  }
  const date = parseDay(input.date);
  if (!date) {
    return { error: "Enter the shift date." };
  }
  const employee = await prisma.employee.findUnique({ where: { id: input.employeeId }, select: { id: true, departmentId: true, active: true } });
  if (!employee?.active) {
    return { error: "Choose an active employee." };
  }
  try {
    const shift = await prisma.shift.create({
      data: { employeeId: employee.id, departmentId: employee.departmentId, date, slot: input.slot },
    });
    await logAction({
      userId: actor.id,
      action: "CREATE",
      entity: "Shift",
      entityId: shift.id,
      details: { employeeId: employee.id, date: formatDay(date), slot: input.slot },
    });
    return { ok: true as const };
  } catch (error) {
    const known = ruled(error);
    if (known) {
      return { error: "That shift is already on the roster." };
    }
    throw error;
  }
}

export async function weekRoster(departmentId: string, week: Date) {
  const start = startOfWeek(week);
  const end = addDays(start, 7);
  const [department, employees, shifts] = await Promise.all([
    prisma.department.findUnique({ where: { id: departmentId }, select: { id: true, name: true } }),
    prisma.employee.findMany({ where: { departmentId, active: true }, orderBy: { fullName: "asc" } }),
    prisma.shift.findMany({
      where: { departmentId, date: { gte: start, lt: end } },
      include: { employee: { select: { fullName: true } } },
    }),
  ]);
  const doubles = new Map<string, { name: string; date: string }>();
  const counts = new Map<string, number>();
  for (const shift of shifts) {
    const key = `${shift.employeeId}:${formatDay(shift.date)}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
    if ((counts.get(key) ?? 0) > 1) {
      doubles.set(key, { name: shift.employee.fullName, date: formatDay(shift.date) });
    }
  }
  return { department, employees, shifts, start, doubles: [...doubles.values()] };
}

export async function saveAttendance(
  actor: Actor,
  input: { employeeId: string; date: string; status: string; overtimeHours: number },
) {
  const block = denied(actor);
  if (block) {
    return block;
  }
  if (!isAttendance(input.status)) {
    return { error: "Choose present, absent, or late." };
  }
  if (!Number.isFinite(input.overtimeHours) || input.overtimeHours < 0 || input.overtimeHours > 12) {
    return { error: "Enter overtime hours from 0 to 12." };
  }
  const date = parseDay(input.date);
  if (!date) {
    return { error: "Enter the attendance date." };
  }
  const employee = await prisma.employee.findUnique({ where: { id: input.employeeId }, select: { id: true, active: true } });
  if (!employee?.active) {
    return { error: "Choose an active employee." };
  }
  const row = await prisma.attendanceDay.upsert({
    where: { employeeId_date: { employeeId: employee.id, date } },
    update: { status: input.status, overtimeHours: input.overtimeHours },
    create: { employeeId: employee.id, date, status: input.status, overtimeHours: input.overtimeHours },
  });
  await logAction({
    userId: actor.id,
    action: "UPDATE",
    entity: "AttendanceDay",
    entityId: row.id,
    details: { employeeId: employee.id, date: formatDay(date), status: input.status },
  });
  return { ok: true as const };
}

async function employeeForActor(actor: Actor) {
  return prisma.employee.findUnique({ where: { userId: actor.id } });
}

export async function requestLeave(
  actor: Actor,
  input: { employeeId?: string; type: string; startDate: string; endDate: string; reason: string },
) {
  const self = await employeeForActor(actor);
  const employeeId = canManageHr(actor.role) && input.employeeId ? input.employeeId : self?.id;
  if (!employeeId) {
    return { error: "No employee record is linked to this account." };
  }
  if (!canManageHr(actor.role) && employeeId !== self?.id) {
    return { error: "You can request leave only for yourself." };
  }
  if (!isLeaveType(input.type)) {
    return { error: "Choose annual, sick, or emergency leave." };
  }
  const reason = leaveReason.safeParse(input.reason);
  if (!reason.success) {
    return { error: firstIssue(reason.error) };
  }
  const start = parseDay(input.startDate);
  const end = parseDay(input.endDate);
  if (!start || !end || end < start) {
    return { error: "Enter a start date and an end date." };
  }
  const days = inclusiveDays(start, end);
  if (days > 60) {
    return { error: "Keep a request to 60 days or fewer." };
  }
  const overlap = await prisma.leaveRequest.findFirst({
    where: { employeeId, status: { in: ["PENDING", "APPROVED"] }, startDate: { lte: end }, endDate: { gte: start } },
    select: { id: true },
  });
  if (overlap) {
    return { error: "Those dates already have a leave request." };
  }
  const request = await prisma.leaveRequest.create({
    data: { employeeId, type: input.type, startDate: start, endDate: end, days, reason: reason.data },
  });
  await logAction({
    userId: actor.id,
    action: "CREATE",
    entity: "LeaveRequest",
    entityId: request.id,
    details: { employeeId, type: input.type, days },
  });
  return { ok: true as const };
}

export async function decideLeave(actor: Actor, input: { requestId: string; status: "APPROVED" | "REJECTED" }) {
  const request = await prisma.leaveRequest.findUnique({
    where: { id: input.requestId },
    include: { employee: { include: { department: { select: { headUserId: true } } } } },
  });
  if (!request || request.status !== "PENDING") {
    return { error: "This request is no longer pending." };
  }
  if (request.employee.userId === actor.id) {
    return { error: "You cannot decide your own leave." };
  }
  const isHead = request.employee.department.headUserId === actor.id;
  if (!isHead && actor.role !== "ADMIN") {
    return { error: "The department head decides this request." };
  }
  const claimed = await prisma.leaveRequest.updateMany({
    where: { id: request.id, status: "PENDING" },
    data: { status: input.status, decidedById: actor.id, decidedAt: new Date() },
  });
  if (claimed.count !== 1) {
    return { error: "This request was already decided." };
  }
  await logAction({
    userId: actor.id,
    action: "UPDATE",
    entity: "LeaveRequest",
    entityId: request.id,
    details: { status: input.status },
  });
  return { ok: true as const };
}

export async function listLeave() {
  return prisma.leaveRequest.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { employee: { select: { fullName: true, userId: true, department: { select: { name: true, headUserId: true } } } } },
  });
}

export async function myLeave(userId: string) {
  const employee = await prisma.employee.findUnique({ where: { userId } });
  if (!employee) {
    return { employee: null, requests: [] };
  }
  const requests = await prisma.leaveRequest.findMany({ where: { employeeId: employee.id }, orderBy: { createdAt: "desc" } });
  return { employee, requests };
}

export async function pendingForHead(userId: string) {
  return prisma.leaveRequest.findMany({
    where: { status: "PENDING", employee: { department: { headUserId: userId }, userId: { not: userId } } },
    include: { employee: { select: { fullName: true, department: { select: { name: true } } } } },
    orderBy: { createdAt: "asc" },
  });
}

export async function myPayslips(userId: string) {
  const employee = await prisma.employee.findUnique({ where: { userId } });
  if (!employee) {
    return [];
  }
  return prisma.payslip.findMany({
    where: { employeeId: employee.id },
    include: { run: true },
    orderBy: [{ run: { year: "desc" } }, { run: { month: "desc" } }],
  });
}

export async function runPayroll(actor: Actor, input: { year: number; month: number; deductions: { employeeId: string; amount: number }[] }) {
  const block = denied(actor);
  if (block) {
    return block;
  }
  if (!Number.isInteger(input.year) || input.year < 2000 || input.year > 2100 || !Number.isInteger(input.month) || input.month < 1 || input.month > 12) {
    return { error: "Choose a valid month." };
  }
  const deductionByEmployee = new Map<string, number>();
  for (const row of input.deductions) {
    if (!Number.isFinite(row.amount) || row.amount < 0 || row.amount > 1000000) {
      return { error: "Enter a deduction from 0 up." };
    }
    deductionByEmployee.set(row.employeeId, roundMoney(row.amount));
  }
  const start = new Date(Date.UTC(input.year, input.month - 1, 1));
  const end = new Date(Date.UTC(input.year, input.month, 1));
  try {
    const run = await prisma.$transaction(async (tx) => {
      const existing = await tx.payrollRun.findUnique({ where: { year_month: { year: input.year, month: input.month } } });
      if (existing) {
        throw new HrRuleError("Payroll for that month has already been run.");
      }
      const employees = await tx.employee.findMany({ where: { active: true } });
      const created = await tx.payrollRun.create({
        data: { year: input.year, month: input.month, createdById: actor.id },
      });
      for (const employee of employees) {
        const attendance = await tx.attendanceDay.findMany({
          where: { employeeId: employee.id, date: { gte: start, lt: end } },
        });
        const hours = attendance.reduce((sum, row) => sum + row.overtimeHours, 0);
        const leave = await tx.leaveRequest.findMany({
          where: { employeeId: employee.id, type: "EMERGENCY", status: "APPROVED", startDate: { lt: end }, endDate: { gte: start } },
        });
        const unpaidDays = leave.reduce((sum, request) => {
          return sum + eachDay(request.startDate, request.endDate).filter((day) => day >= start && day < end).length;
        }, 0);
        const overtime = overtimePay(employee.basicSalary, hours);
        const unpaidLeave = unpaidLeavePay(employee.basicSalary, unpaidDays);
        const deductions = deductionByEmployee.get(employee.id) ?? 0;
        const net = roundMoney(employee.basicSalary + employee.allowances + overtime - deductions - unpaidLeave);
        await tx.payslip.create({
          data: {
            runId: created.id,
            employeeId: employee.id,
            basicSalary: employee.basicSalary,
            allowances: employee.allowances,
            overtime,
            deductions,
            unpaidLeave,
            net,
          },
        });
      }
      return created;
    });
    await logAction({
      userId: actor.id,
      action: "CREATE",
      entity: "PayrollRun",
      entityId: run.id,
      details: { year: input.year, month: input.month },
    });
    return { ok: true as const, runId: run.id };
  } catch (error) {
    const known = ruled(error);
    if (known) {
      return known;
    }
    throw error;
  }
}

export async function listRuns() {
  return prisma.payrollRun.findMany({ orderBy: [{ year: "desc" }, { month: "desc" }], include: { _count: { select: { payslips: true } } } });
}

export async function getRun(id: string) {
  const run = await prisma.payrollRun.findUnique({
    where: { id },
    include: { payslips: { include: { employee: { include: { department: { select: { name: true } } } } } } },
  });
  if (!run) {
    return null;
  }
  const byDepartment = new Map<string, { count: number; net: number }>();
  for (const slip of run.payslips) {
    const name = slip.employee.department.name;
    const current = byDepartment.get(name) ?? { count: 0, net: 0 };
    current.count += 1;
    current.net = roundMoney(current.net + slip.net);
    byDepartment.set(name, current);
  }
  return { run, summary: [...byDepartment.entries()].sort((left, right) => left[0].localeCompare(right[0])) };
}

export async function getPayslip(id: string) {
  return prisma.payslip.findUnique({
    where: { id },
    include: { run: true, employee: { include: { department: { select: { name: true } }, user: { select: { id: true } } } } },
  });
}

export async function savePosting(actor: Actor, input: { title: string; departmentId: string; description: string }) {
  const block = denied(actor);
  if (block) {
    return block;
  }
  const parsed = postingFields.safeParse(input);
  if (!parsed.success) {
    return { error: firstIssue(parsed.error) };
  }
  const department = await prisma.department.findUnique({ where: { id: parsed.data.departmentId }, select: { id: true } });
  if (!department) {
    return { error: "Choose a department." };
  }
  const posting = await prisma.jobPosting.create({
    data: { title: parsed.data.title, departmentId: department.id, description: parsed.data.description },
  });
  await logAction({
    userId: actor.id,
    action: "CREATE",
    entity: "JobPosting",
    entityId: posting.id,
    details: { departmentId: department.id },
  });
  return { ok: true as const, postingId: posting.id };
}

export async function listPostings() {
  return prisma.jobPosting.findMany({
    orderBy: { createdAt: "desc" },
    include: { department: { select: { name: true } }, _count: { select: { applicants: true } } },
  });
}

export async function getPosting(id: string) {
  return prisma.jobPosting.findUnique({
    where: { id },
    include: { department: true, applicants: { orderBy: { createdAt: "asc" }, include: { employee: { select: { staffNumber: true } } } } },
  });
}

export async function addApplicant(actor: Actor, input: { postingId: string; fullName: string; email: string }) {
  const block = denied(actor);
  if (block) {
    return block;
  }
  const parsed = applicantFields.safeParse(input);
  if (!parsed.success) {
    return { error: firstIssue(parsed.error) };
  }
  const posting = await prisma.jobPosting.findUnique({ where: { id: input.postingId } });
  if (!posting || posting.status !== "OPEN") {
    return { error: "This posting is not open." };
  }
  try {
    const applicant = await prisma.applicant.create({
      data: { postingId: posting.id, fullName: parsed.data.fullName, email: parsed.data.email.toLowerCase() },
    });
    await logAction({
      userId: actor.id,
      action: "CREATE",
      entity: "Applicant",
      entityId: applicant.id,
      details: { postingId: posting.id, stage: "APPLIED" },
    });
    return { ok: true as const };
  } catch (error) {
    const known = ruled(error);
    if (known) {
      return { error: "That email is already on this posting." };
    }
    throw error;
  }
}

export async function setApplicantStage(actor: Actor, input: { applicantId: string; stage: string }) {
  const block = denied(actor);
  if (block) {
    return block;
  }
  if (input.stage === "HIRED" || !isStage(input.stage)) {
    return { error: "Choose applied, interview, or rejected." };
  }
  const applicant = await prisma.applicant.findUnique({ where: { id: input.applicantId } });
  if (!applicant || applicant.stage === "HIRED") {
    return { error: "This applicant can no longer change stage." };
  }
  await prisma.applicant.update({ where: { id: applicant.id }, data: { stage: input.stage } });
  await logAction({
    userId: actor.id,
    action: "UPDATE",
    entity: "Applicant",
    entityId: applicant.id,
    details: { stage: input.stage },
  });
  return { ok: true as const };
}

export async function hireApplicant(
  actor: Actor,
  input: { applicantId: string; contractType: string; basicSalary: number; allowances: number },
) {
  const block = denied(actor);
  if (block) {
    return block;
  }
  if (!isContract(input.contractType)) {
    return { error: "Choose a contract type." };
  }
  if (!Number.isFinite(input.basicSalary) || input.basicSalary < 0 || !Number.isFinite(input.allowances) || input.allowances < 0) {
    return { error: "Enter a salary and allowances from 0 up." };
  }
  try {
    const employee = await prisma.$transaction(async (tx) => {
      const applicant = await tx.applicant.findUnique({ where: { id: input.applicantId }, include: { posting: true } });
      if (!applicant || applicant.stage === "HIRED" || applicant.employeeId) {
        throw new HrRuleError("This applicant has already been hired.");
      }
      const created = await tx.employee.create({
        data: {
          staffNumber: await nextStaffNumber(tx),
          fullName: applicant.fullName,
          jobTitle: applicant.posting.title,
          departmentId: applicant.posting.departmentId,
          hireDate: todayStamp(),
          contractType: input.contractType,
          basicSalary: roundMoney(input.basicSalary),
          allowances: roundMoney(input.allowances),
        },
      });
      const claimed = await tx.applicant.updateMany({
        where: { id: applicant.id, stage: { not: "HIRED" } },
        data: { stage: "HIRED", employeeId: created.id },
      });
      if (claimed.count !== 1) {
        throw new HrRuleError("This applicant has already been hired.");
      }
      return created;
    });
    await logAction({
      userId: actor.id,
      action: "CREATE",
      entity: "Employee",
      entityId: employee.id,
      details: { staffNumber: employee.staffNumber, departmentId: employee.departmentId },
    });
    await logAction({
      userId: actor.id,
      action: "UPDATE",
      entity: "Applicant",
      entityId: input.applicantId,
      details: { stage: "HIRED" },
    });
    return { ok: true as const, employeeId: employee.id };
  } catch (error) {
    const known = ruled(error);
    if (known) {
      return known;
    }
    throw error;
  }
}

export async function saveCourse(actor: Actor, input: { name: string; mandatory: boolean }) {
  const block = denied(actor);
  if (block) {
    return block;
  }
  const name = input.name.trim();
  if (name.length < 2 || name.length > 80) {
    return { error: "Enter a course name." };
  }
  try {
    const course = await prisma.course.create({ data: { name, mandatory: input.mandatory } });
    await logAction({
      userId: actor.id,
      action: "CREATE",
      entity: "Course",
      entityId: course.id,
      details: { mandatory: course.mandatory },
    });
    return { ok: true as const };
  } catch (error) {
    const known = ruled(error);
    if (known) {
      return { error: "That course is already on the list." };
    }
    throw error;
  }
}

export async function saveTraining(
  actor: Actor,
  input: { employeeId: string; courseId: string; attendedOn: string; certificate: string; expiresOn: string },
) {
  const block = denied(actor);
  if (block) {
    return block;
  }
  const attendedOn = parseDay(input.attendedOn);
  const expiresOn = input.expiresOn ? parseDay(input.expiresOn) : null;
  if (!attendedOn || (input.expiresOn && !expiresOn)) {
    return { error: "Enter the attendance date." };
  }
  const certificate = input.certificate.trim();
  if (certificate.length > 80) {
    return { error: "Keep the certificate under 80 characters." };
  }
  const [employee, course] = await Promise.all([
    prisma.employee.findUnique({ where: { id: input.employeeId }, select: { id: true } }),
    prisma.course.findUnique({ where: { id: input.courseId }, select: { id: true, mandatory: true } }),
  ]);
  if (!employee || !course) {
    return { error: "Choose an employee and a course." };
  }
  if (course.mandatory && !expiresOn) {
    return { error: "Mandatory training needs an expiry date." };
  }
  const record = await prisma.trainingRecord.create({
    data: { employeeId: employee.id, courseId: course.id, attendedOn, certificate, expiresOn },
  });
  await logAction({
    userId: actor.id,
    action: "CREATE",
    entity: "TrainingRecord",
    entityId: record.id,
    details: { employeeId: employee.id, courseId: course.id },
  });
  return { ok: true as const };
}

export async function listCourses() {
  return prisma.course.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { records: true } } } });
}

export async function listTraining() {
  return prisma.trainingRecord.findMany({
    orderBy: { attendedOn: "desc" },
    take: 40,
    include: { course: true, employee: { select: { fullName: true } } },
  });
}

export async function hrAlerts() {
  const soon = addDays(todayStamp(), 30);
  const [licenses, training, mandatory, clinical] = await Promise.all([
    prisma.employee.findMany({
      where: { active: true, licenseExpiry: { lte: soon } },
      include: { department: { select: { name: true } } },
      orderBy: { licenseExpiry: "asc" },
    }),
    prisma.trainingRecord.findMany({
      where: { course: { mandatory: true }, expiresOn: { lte: soon } },
      include: { course: true, employee: { select: { fullName: true, department: { select: { name: true } } } } },
      orderBy: { expiresOn: "asc" },
    }),
    prisma.course.findMany({ where: { mandatory: true }, select: { id: true, name: true } }),
    prisma.employee.findMany({
      where: { active: true, OR: [{ user: { role: { in: ["DOCTOR", "NURSE"] } } }, { jobTitle: { contains: "nurse" } }, { jobTitle: { contains: "Nurse" } }, { jobTitle: { contains: "Doctor" } }] },
      include: { training: { select: { courseId: true } }, department: { select: { name: true } } },
    }),
  ]);
  const missing = clinical.flatMap((employee) => {
    const held = new Set(employee.training.map((row) => row.courseId));
    return mandatory
      .filter((course) => !held.has(course.id))
      .map((course) => ({ employeeId: employee.id, name: employee.fullName, department: employee.department.name, course: course.name }));
  });
  return { licenses, training, missing };
}
