import { Suspense } from "react";
import { notFound } from "next/navigation";
import { logAction } from "@/lib/audit";
import { requireModule } from "@/lib/session";
import { formatDay } from "../../dates";
import { EmployeeForm } from "../../forms";
import { contractLabels, isContract } from "../../labels";
import { money } from "../../money";
import { HrFrame } from "../../nav";
import { getEmployee, linkableUsers, listDepartments } from "../../records";

export default function EmployeePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Employee params={params} />
    </Suspense>
  );
}

async function Employee({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireModule("hr");
  const { id } = await params;
  const employee = await getEmployee(id);
  if (!employee) {
    notFound();
  }
  const [departments, users] = await Promise.all([listDepartments(), linkableUsers(employee.userId)]);
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "Employee",
    entityId: employee.id,
    details: { staffNumber: employee.staffNumber },
  });
  return (
    <HrFrame current="staff">
      <div>
        <p className="text-sm text-slate-500">{employee.staffNumber}</p>
        <h1 className="text-2xl font-semibold text-blue-950">{employee.fullName}</h1>
        <p className="text-sm text-slate-600">
          {employee.jobTitle} · {employee.department.name} · {isContract(employee.contractType) ? contractLabels[employee.contractType] : employee.contractType}
        </p>
        <p className="text-sm text-slate-600">
          Basic {money(employee.basicSalary)} · Allowances {money(employee.allowances)}
          {employee.licenseExpiry ? ` · License expires ${formatDay(employee.licenseExpiry)}` : ""}
        </p>
      </div>
      <EmployeeForm
        departments={departments}
        users={users}
        employee={{
          id: employee.id,
          fullName: employee.fullName,
          jobTitle: employee.jobTitle,
          departmentId: employee.departmentId,
          hireDate: formatDay(employee.hireDate),
          contractType: employee.contractType,
          qualifications: employee.qualifications,
          licenseNumber: employee.licenseNumber,
          licenseExpiry: employee.licenseExpiry ? formatDay(employee.licenseExpiry) : "",
          basicSalary: employee.basicSalary,
          allowances: employee.allowances,
          userId: employee.userId ?? "",
          active: employee.active,
        }}
      />
    </HrFrame>
  );
}
