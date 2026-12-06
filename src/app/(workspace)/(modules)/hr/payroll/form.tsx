"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { payrollAction } from "../actions";

const fieldClassName =
  "w-full rounded-lg border border-blue-100 bg-white px-3 py-2 text-sm outline-none focus-visible:border-blue-500 focus-visible:ring-3 focus-visible:ring-blue-200";

export function PayrollForm({
  year,
  month,
  employees,
}: {
  year: number;
  month: number;
  employees: { id: string; fullName: string; department: { name: string } }[];
}) {
  const [state, action, pending] = useActionState(payrollAction, {});
  return (
    <form action={action} className="grid gap-3 rounded-lg border border-blue-100 bg-white p-4">
      <h2 className="font-semibold text-blue-950">Run a month</h2>
      <p className="text-sm text-slate-600">Net pay is basic + allowances + overtime − deductions − unpaid emergency leave. Overtime uses hours recorded on attendance.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm">
          Year
          <input className={fieldClassName} name="year" type="number" min={2000} max={2100} defaultValue={year} required />
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          Month
          <input className={fieldClassName} name="month" type="number" min={1} max={12} defaultValue={month} required />
        </label>
      </div>
      <div className="flex flex-col gap-2">
        {employees.map((employee) => (
          <label key={employee.id} className="grid gap-2 text-sm sm:grid-cols-[1fr_8rem] sm:items-center">
            <span>
              {employee.fullName} <span className="text-slate-500">{employee.department.name}</span>
            </span>
            <input type="hidden" name="employeeId" value={employee.id} />
            <input className={fieldClassName} name={`deduction_${employee.id}`} type="number" min={0} step="0.01" defaultValue={0} aria-label={`Deduction for ${employee.fullName}`} />
          </label>
        ))}
      </div>
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Running…" : "Run payroll"}
        </Button>
      </div>
    </form>
  );
}
