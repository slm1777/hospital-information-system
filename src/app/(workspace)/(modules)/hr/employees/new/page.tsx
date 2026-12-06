import { Suspense } from "react";
import { requireModule } from "@/lib/session";
import { EmployeeForm } from "../../forms";
import { HrFrame } from "../../nav";
import { linkableUsers, listDepartments } from "../../records";

export default function NewEmployeePage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <NewEmployee />
    </Suspense>
  );
}

async function NewEmployee() {
  await requireModule("hr");
  const [departments, users] = await Promise.all([listDepartments(), linkableUsers()]);
  return (
    <HrFrame current="staff">
      <h1 className="text-2xl font-semibold text-blue-950">New employee</h1>
      <EmployeeForm departments={departments} users={users} />
    </HrFrame>
  );
}
