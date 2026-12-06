import Link from "next/link";
import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { requireModule } from "@/lib/session";
import { formatDay } from "./dates";
import { HrFrame } from "./nav";
import { hrAlerts } from "./records";

export default function HrPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Alerts />
    </Suspense>
  );
}

async function Alerts() {
  const user = await requireModule("hr");
  const alerts = await hrAlerts();
  await logAction({ userId: user.id, action: "VIEW", entity: "Employee", entityId: "alerts" });
  return (
    <HrFrame current="alerts">
      <h1 className="text-2xl font-semibold text-blue-950">HR</h1>
      <section className="rounded-lg border border-blue-100 bg-white p-4">
        <h2 className="mb-3 font-semibold text-blue-950">Licenses expiring within 30 days</h2>
        {alerts.licenses.length === 0 ? (
          <p className="text-sm text-slate-600">No licenses are due.</p>
        ) : (
          <ul className="flex flex-col gap-2 text-sm">
            {alerts.licenses.map((employee) => (
              <li key={employee.id}>
                <Link href={`/hr/employees/${employee.id}`} className="font-medium text-blue-800">
                  {employee.fullName}
                </Link>{" "}
                · {employee.department.name} · {employee.licenseExpiry ? formatDay(employee.licenseExpiry) : ""}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="rounded-lg border border-blue-100 bg-white p-4">
        <h2 className="mb-3 font-semibold text-blue-950">Mandatory training expiring soon</h2>
        {alerts.training.length === 0 ? (
          <p className="text-sm text-slate-600">No certificates are due.</p>
        ) : (
          <ul className="flex flex-col gap-2 text-sm">
            {alerts.training.map((record) => (
              <li key={record.id}>
                {record.employee.fullName} · {record.course.name} · {record.expiresOn ? formatDay(record.expiresOn) : ""}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="rounded-lg border border-blue-100 bg-white p-4">
        <h2 className="mb-3 font-semibold text-blue-950">Missing mandatory training</h2>
        {alerts.missing.length === 0 ? (
          <p className="text-sm text-slate-600">Doctors and nurses have the mandatory courses.</p>
        ) : (
          <ul className="flex flex-col gap-2 text-sm">
            {alerts.missing.map((row) => (
              <li key={`${row.employeeId}-${row.course}`}>
                {row.name} · {row.department} · {row.course}
              </li>
            ))}
          </ul>
        )}
      </section>
    </HrFrame>
  );
}
