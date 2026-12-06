import Link from "next/link";
import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { requireModule } from "@/lib/session";
import { HrFrame } from "../nav";
import { listEmployees } from "../records";

export default function EmployeesPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Employees />
    </Suspense>
  );
}

async function Employees() {
  const user = await requireModule("hr");
  const employees = await listEmployees();
  await logAction({ userId: user.id, action: "VIEW", entity: "Employee", entityId: "list" });
  return (
    <HrFrame current="staff">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-blue-950">Staff</h1>
        <Link href="/hr/employees/new" className="text-sm font-medium text-blue-800">
          New employee
        </Link>
      </div>
      <div className="overflow-x-auto rounded-lg border border-blue-100 bg-white">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-blue-50 text-blue-950">
            <tr>
              <th className="px-4 py-2 font-medium">Staff</th>
              <th className="px-4 py-2 font-medium">Title</th>
              <th className="px-4 py-2 font-medium">Department</th>
            </tr>
          </thead>
          <tbody>
            {employees.map((employee) => (
              <tr key={employee.id} className="border-t border-blue-50">
                <td className="px-4 py-2">
                  <Link href={`/hr/employees/${employee.id}`} className="font-medium text-blue-800">
                    {employee.fullName}
                  </Link>
                  <div className="text-slate-500">{employee.staffNumber}</div>
                </td>
                <td className="px-4 py-2">{employee.jobTitle}</td>
                <td className="px-4 py-2">{employee.department.name}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </HrFrame>
  );
}
