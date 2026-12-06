"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import {
  applicantAction,
  attendanceAction,
  courseAction,
  decideLeaveAction,
  hireAction,
  leaveAction,
  postingAction,
  saveEmployeeAction,
  shiftAction,
  trainingAction,
} from "./actions";
import { attendanceStatuses, attendanceLabels, contractLabels, contractTypes, leaveTypeLabels, leaveTypes, slotLabels, shiftSlots } from "./labels";

const fieldClassName =
  "w-full rounded-lg border border-blue-100 bg-white px-3 py-2 text-sm outline-none focus-visible:border-blue-500 focus-visible:ring-3 focus-visible:ring-blue-200";

const buttonClassName = "h-9 rounded-lg bg-blue-700 px-3 text-sm font-medium text-white disabled:opacity-50";

export function EmployeeForm({
  employee,
  departments,
  users,
}: {
  employee?: {
    id: string;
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
  };
  departments: { id: string; name: string }[];
  users: { id: string; name: string; email: string }[];
}) {
  const [state, action, pending] = useActionState(saveEmployeeAction, {});
  return (
    <form action={action} className="grid gap-3 rounded-lg border border-blue-100 bg-white p-4">
      {employee ? <input type="hidden" name="id" value={employee.id} /> : null}
      <label className="flex flex-col gap-1.5 text-sm">
        Name
        <input className={fieldClassName} name="fullName" required maxLength={80} defaultValue={employee?.fullName ?? ""} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Job title
        <input className={fieldClassName} name="jobTitle" required maxLength={80} defaultValue={employee?.jobTitle ?? ""} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Department
        <select className={`${fieldClassName} h-9`} name="departmentId" required defaultValue={employee?.departmentId ?? ""}>
          <option value="">Choose a department</option>
          {departments.map((department) => (
            <option key={department.id} value={department.id}>
              {department.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Hire date
        <input className={fieldClassName} name="hireDate" type="date" required defaultValue={employee?.hireDate ?? ""} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Contract
        <select className={`${fieldClassName} h-9`} name="contractType" required defaultValue={employee?.contractType ?? "PERMANENT"}>
          {contractTypes.map((type) => (
            <option key={type} value={type}>
              {contractLabels[type]}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Qualifications
        <textarea className={fieldClassName} name="qualifications" rows={2} maxLength={500} defaultValue={employee?.qualifications ?? ""} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        License number
        <input className={fieldClassName} name="licenseNumber" maxLength={40} defaultValue={employee?.licenseNumber ?? ""} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        License expiry
        <input className={fieldClassName} name="licenseExpiry" type="date" defaultValue={employee?.licenseExpiry ?? ""} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Basic salary
        <input className={fieldClassName} name="basicSalary" type="number" min={0} step="0.01" required defaultValue={employee?.basicSalary ?? 0} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Allowances
        <input className={fieldClassName} name="allowances" type="number" min={0} step="0.01" required defaultValue={employee?.allowances ?? 0} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        System account
        <select className={`${fieldClassName} h-9`} name="userId" defaultValue={employee?.userId ?? ""}>
          <option value="">No system access</option>
          {users.map((user) => (
            <option key={user.id} value={user.id}>
              {user.name} · {user.email}
            </option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="active" defaultChecked={employee?.active ?? true} />
        Active
      </label>
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save employee"}
        </Button>
      </div>
    </form>
  );
}

export function ShiftForm({
  departmentId,
  week,
  employees,
}: {
  departmentId: string;
  week: string;
  employees: { id: string; fullName: string }[];
}) {
  const [state, action, pending] = useActionState(shiftAction, {});
  return (
    <form action={action} className="grid gap-3 rounded-lg border border-blue-100 bg-white p-4 sm:grid-cols-4 sm:items-end">
      <input type="hidden" name="departmentId" value={departmentId} />
      <input type="hidden" name="week" value={week} />
      <label className="flex flex-col gap-1.5 text-sm">
        Employee
        <select className={`${fieldClassName} h-9`} name="employeeId" required defaultValue="">
          <option value="">Choose</option>
          {employees.map((employee) => (
            <option key={employee.id} value={employee.id}>
              {employee.fullName}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Date
        <input className={fieldClassName} name="date" type="date" required />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Shift
        <select className={`${fieldClassName} h-9`} name="slot" defaultValue="MORNING">
          {shiftSlots.map((slot) => (
            <option key={slot} value={slot}>
              {slotLabels[slot]}
            </option>
          ))}
        </select>
      </label>
      <Button type="submit" disabled={pending || employees.length === 0}>
        {pending ? "Adding…" : "Add shift"}
      </Button>
      {state.error ? <p className="text-sm text-destructive sm:col-span-4">{state.error}</p> : null}
    </form>
  );
}

export function AttendanceForm({ employees }: { employees: { id: string; fullName: string }[] }) {
  const [state, action, pending] = useActionState(attendanceAction, {});
  return (
    <form action={action} className="grid gap-3 rounded-lg border border-blue-100 bg-white p-4 sm:grid-cols-5 sm:items-end">
      <label className="flex flex-col gap-1.5 text-sm">
        Employee
        <select className={`${fieldClassName} h-9`} name="employeeId" required defaultValue="">
          <option value="">Choose</option>
          {employees.map((employee) => (
            <option key={employee.id} value={employee.id}>
              {employee.fullName}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Date
        <input className={fieldClassName} name="date" type="date" required />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Status
        <select className={`${fieldClassName} h-9`} name="status" defaultValue="PRESENT">
          {attendanceStatuses.map((status) => (
            <option key={status} value={status}>
              {attendanceLabels[status]}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Overtime hours
        <input className={fieldClassName} name="overtimeHours" type="number" min={0} max={12} step="0.5" defaultValue={0} required />
      </label>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </Button>
      {state.error ? <p className="text-sm text-destructive sm:col-span-5">{state.error}</p> : null}
    </form>
  );
}

export function LeaveForm({
  back,
  employees,
}: {
  back: "/me" | "/hr/leave";
  employees?: { id: string; fullName: string }[];
}) {
  const [state, action, pending] = useActionState(leaveAction, {});
  return (
    <form action={action} className="grid gap-3 rounded-lg border border-blue-100 bg-white p-4">
      <h2 className="font-semibold text-blue-950">Request leave</h2>
      <input type="hidden" name="back" value={back} />
      {employees ? (
        <label className="flex flex-col gap-1.5 text-sm">
          Employee
          <select className={`${fieldClassName} h-9`} name="employeeId" required defaultValue="">
            <option value="">Choose</option>
            {employees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.fullName}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <label className="flex flex-col gap-1.5 text-sm">
        Type
        <select className={`${fieldClassName} h-9`} name="type" defaultValue="ANNUAL">
          {leaveTypes.map((type) => (
            <option key={type} value={type}>
              {leaveTypeLabels[type]}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Start
        <input className={fieldClassName} name="startDate" type="date" required />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        End
        <input className={fieldClassName} name="endDate" type="date" required />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Reason
        <textarea className={fieldClassName} name="reason" required minLength={3} maxLength={500} rows={3} />
      </label>
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Sending…" : "Submit request"}
        </Button>
      </div>
    </form>
  );
}

export function DecideForm({ requestId, back }: { requestId: string; back: "/me" | "/hr/leave" }) {
  const [state, action, pending] = useActionState(decideLeaveAction, {});
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="requestId" value={requestId} />
      <input type="hidden" name="back" value={back} />
      <button type="submit" name="status" value="APPROVED" disabled={pending} className={buttonClassName}>
        Approve
      </button>
      <button type="submit" name="status" value="REJECTED" disabled={pending} className={buttonClassName}>
        Reject
      </button>
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
    </form>
  );
}

export function PostingForm({ departments }: { departments: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(postingAction, {});
  return (
    <form action={action} className="grid gap-3 rounded-lg border border-blue-100 bg-white p-4">
      <label className="flex flex-col gap-1.5 text-sm">
        Title
        <input className={fieldClassName} name="title" required maxLength={80} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Department
        <select className={`${fieldClassName} h-9`} name="departmentId" required defaultValue="">
          <option value="">Choose</option>
          {departments.map((department) => (
            <option key={department.id} value={department.id}>
              {department.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Description
        <textarea className={fieldClassName} name="description" rows={3} maxLength={500} />
      </label>
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Post job"}
        </Button>
      </div>
    </form>
  );
}

export function ApplicantForm({ postingId }: { postingId: string }) {
  const [state, action, pending] = useActionState(applicantAction, {});
  return (
    <form action={action} className="grid gap-3 rounded-lg border border-blue-100 bg-white p-4 sm:grid-cols-3 sm:items-end">
      <input type="hidden" name="postingId" value={postingId} />
      <label className="flex flex-col gap-1.5 text-sm">
        Name
        <input className={fieldClassName} name="fullName" required maxLength={80} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Email
        <input className={fieldClassName} name="email" type="email" required maxLength={120} />
      </label>
      <Button type="submit" disabled={pending}>
        {pending ? "Adding…" : "Add applicant"}
      </Button>
      {state.error ? <p className="text-sm text-destructive sm:col-span-3">{state.error}</p> : null}
    </form>
  );
}

export function HireForm({ applicantId }: { applicantId: string }) {
  const [state, action, pending] = useActionState(hireAction, {});
  return (
    <form action={action} className="grid gap-2 sm:grid-cols-4 sm:items-end">
      <input type="hidden" name="applicantId" value={applicantId} />
      <label className="flex flex-col gap-1 text-sm">
        Contract
        <select className={`${fieldClassName} h-9`} name="contractType" defaultValue="PERMANENT">
          {contractTypes.map((type) => (
            <option key={type} value={type}>
              {contractLabels[type]}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Basic
        <input className={fieldClassName} name="basicSalary" type="number" min={0} step="0.01" required defaultValue={0} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Allowances
        <input className={fieldClassName} name="allowances" type="number" min={0} step="0.01" required defaultValue={0} />
      </label>
      <Button type="submit" disabled={pending}>
        {pending ? "Hiring…" : "Hire"}
      </Button>
      {state.error ? <p className="text-sm text-destructive sm:col-span-4">{state.error}</p> : null}
    </form>
  );
}

export function CourseForm() {
  const [state, action, pending] = useActionState(courseAction, {});
  return (
    <form action={action} className="grid gap-3 rounded-lg border border-blue-100 bg-white p-4 sm:grid-cols-[1fr_auto_auto] sm:items-end">
      <label className="flex flex-col gap-1.5 text-sm">
        Course
        <input className={fieldClassName} name="name" required maxLength={80} />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="mandatory" />
        Mandatory
      </label>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Add course"}
      </Button>
      {state.error ? <p className="text-sm text-destructive sm:col-span-3">{state.error}</p> : null}
    </form>
  );
}

export function TrainingForm({
  employees,
  courses,
}: {
  employees: { id: string; fullName: string }[];
  courses: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState(trainingAction, {});
  return (
    <form action={action} className="grid gap-3 rounded-lg border border-blue-100 bg-white p-4">
      <label className="flex flex-col gap-1.5 text-sm">
        Employee
        <select className={`${fieldClassName} h-9`} name="employeeId" required defaultValue="">
          <option value="">Choose</option>
          {employees.map((employee) => (
            <option key={employee.id} value={employee.id}>
              {employee.fullName}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Course
        <select className={`${fieldClassName} h-9`} name="courseId" required defaultValue="">
          <option value="">Choose</option>
          {courses.map((course) => (
            <option key={course.id} value={course.id}>
              {course.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Attended
        <input className={fieldClassName} name="attendedOn" type="date" required />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Certificate
        <input className={fieldClassName} name="certificate" maxLength={80} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Expires
        <input className={fieldClassName} name="expiresOn" type="date" />
      </label>
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Record attendance"}
        </Button>
      </div>
    </form>
  );
}
