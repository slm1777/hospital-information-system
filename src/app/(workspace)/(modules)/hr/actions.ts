"use server";

import { redirect } from "next/navigation";
import { requireModule, requireUser } from "@/lib/session";
import {
  addApplicant,
  addShift,
  decideLeave,
  hireApplicant,
  requestLeave,
  runPayroll,
  saveAttendance,
  saveCourse,
  saveEmployee,
  savePosting,
  saveTraining,
  setApplicantStage,
} from "./records";

function employeePath(id: string) {
  return `/hr/employees/${id}`;
}

export async function saveEmployeeAction(_previous: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const user = await requireModule("hr");
  const id = String(formData.get("id") ?? "");
  const result = await saveEmployee(user, {
    ...(id ? { id } : {}),
    fullName: String(formData.get("fullName") ?? ""),
    jobTitle: String(formData.get("jobTitle") ?? ""),
    departmentId: String(formData.get("departmentId") ?? ""),
    hireDate: String(formData.get("hireDate") ?? ""),
    contractType: String(formData.get("contractType") ?? ""),
    qualifications: String(formData.get("qualifications") ?? ""),
    licenseNumber: String(formData.get("licenseNumber") ?? ""),
    licenseExpiry: String(formData.get("licenseExpiry") ?? ""),
    basicSalary: Number(formData.get("basicSalary")),
    allowances: Number(formData.get("allowances")),
    userId: String(formData.get("userId") ?? ""),
    active: formData.get("active") === "on",
  });
  if ("error" in result) {
    return result;
  }
  redirect(employeePath(result.employeeId));
}

export async function shiftAction(_previous: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const user = await requireModule("hr");
  const result = await addShift(user, {
    employeeId: String(formData.get("employeeId") ?? ""),
    date: String(formData.get("date") ?? ""),
    slot: String(formData.get("slot") ?? ""),
  });
  if ("error" in result) {
    return result;
  }
  const department = String(formData.get("departmentId") ?? "");
  const week = String(formData.get("week") ?? "");
  redirect(`/hr/roster?department=${encodeURIComponent(department)}&week=${encodeURIComponent(week)}`);
}

export async function attendanceAction(_previous: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const user = await requireModule("hr");
  const result = await saveAttendance(user, {
    employeeId: String(formData.get("employeeId") ?? ""),
    date: String(formData.get("date") ?? ""),
    status: String(formData.get("status") ?? ""),
    overtimeHours: Number(formData.get("overtimeHours")),
  });
  if ("error" in result) {
    return result;
  }
  redirect("/hr/attendance");
}

export async function leaveAction(_previous: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const user = await requireUser();
  const result = await requestLeave(user, {
    employeeId: String(formData.get("employeeId") ?? ""),
    type: String(formData.get("type") ?? ""),
    startDate: String(formData.get("startDate") ?? ""),
    endDate: String(formData.get("endDate") ?? ""),
    reason: String(formData.get("reason") ?? ""),
  });
  if ("error" in result) {
    return result;
  }
  const back = String(formData.get("back") ?? "/me");
  redirect(back === "/hr/leave" ? "/hr/leave" : "/me");
}

export async function decideLeaveAction(_previous: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const user = await requireUser();
  const status = String(formData.get("status") ?? "");
  if (status !== "APPROVED" && status !== "REJECTED") {
    return { error: "Choose approve or reject." };
  }
  const result = await decideLeave(user, { requestId: String(formData.get("requestId") ?? ""), status });
  if ("error" in result) {
    return result;
  }
  const back = String(formData.get("back") ?? "/me");
  redirect(back === "/hr/leave" ? "/hr/leave" : "/me");
}

export async function payrollAction(_previous: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const user = await requireModule("hr");
  const deductions = formData.getAll("employeeId").map((id) => ({
    employeeId: String(id),
    amount: Number(formData.get(`deduction_${String(id)}`) ?? 0),
  }));
  const result = await runPayroll(user, {
    year: Number(formData.get("year")),
    month: Number(formData.get("month")),
    deductions,
  });
  if ("error" in result) {
    return result;
  }
  redirect(`/hr/payroll/${result.runId}`);
}

export async function postingAction(_previous: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const user = await requireModule("hr");
  const result = await savePosting(user, {
    title: String(formData.get("title") ?? ""),
    departmentId: String(formData.get("departmentId") ?? ""),
    description: String(formData.get("description") ?? ""),
  });
  if ("error" in result) {
    return result;
  }
  redirect(`/hr/jobs/${result.postingId}`);
}

export async function applicantAction(_previous: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const user = await requireModule("hr");
  const postingId = String(formData.get("postingId") ?? "");
  const result = await addApplicant(user, {
    postingId,
    fullName: String(formData.get("fullName") ?? ""),
    email: String(formData.get("email") ?? ""),
  });
  if ("error" in result) {
    return result;
  }
  redirect(`/hr/jobs/${postingId}`);
}

export async function stageAction(formData: FormData) {
  const user = await requireModule("hr");
  const postingId = String(formData.get("postingId") ?? "");
  const result = await setApplicantStage(user, {
    applicantId: String(formData.get("applicantId") ?? ""),
    stage: String(formData.get("stage") ?? ""),
  });
  const error = "error" in result ? result.error : undefined;
  redirect(`/hr/jobs/${postingId}${error ? `?error=${encodeURIComponent(error)}` : ""}`);
}

export async function hireAction(_previous: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const user = await requireModule("hr");
  const result = await hireApplicant(user, {
    applicantId: String(formData.get("applicantId") ?? ""),
    contractType: String(formData.get("contractType") ?? ""),
    basicSalary: Number(formData.get("basicSalary")),
    allowances: Number(formData.get("allowances")),
  });
  if ("error" in result) {
    return result;
  }
  redirect(`/hr/employees/${result.employeeId}`);
}

export async function courseAction(_previous: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const user = await requireModule("hr");
  const result = await saveCourse(user, {
    name: String(formData.get("name") ?? ""),
    mandatory: formData.get("mandatory") === "on",
  });
  if ("error" in result) {
    return result;
  }
  redirect("/hr/training");
}

export async function trainingAction(_previous: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const user = await requireModule("hr");
  const result = await saveTraining(user, {
    employeeId: String(formData.get("employeeId") ?? ""),
    courseId: String(formData.get("courseId") ?? ""),
    attendedOn: String(formData.get("attendedOn") ?? ""),
    certificate: String(formData.get("certificate") ?? ""),
    expiresOn: String(formData.get("expiresOn") ?? ""),
  });
  if ("error" in result) {
    return result;
  }
  redirect("/hr/training");
}
