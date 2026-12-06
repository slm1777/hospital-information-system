import Link from "next/link";
import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { requireUser } from "@/lib/session";
import { formatDay } from "../(modules)/hr/dates";
import { DecideForm, LeaveForm } from "../(modules)/hr/forms";
import { isLeaveType, leaveStatusLabels, leaveTypeLabels } from "../(modules)/hr/labels";
import { money } from "../(modules)/hr/money";
import { myLeave, myPayslips, pendingForHead } from "../(modules)/hr/records";

export default function MyRecordPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <MyRecord />
    </Suspense>
  );
}

async function MyRecord() {
  const user = await requireUser();
  const [leave, payslips, pending] = await Promise.all([myLeave(user.id), myPayslips(user.id), pendingForHead(user.id)]);
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "Payslip",
    entityId: user.id,
    details: { scope: "self" },
  });
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-6 py-10">
      <h1 className="text-2xl font-semibold text-blue-950">My record</h1>
      {!leave.employee ? <p className="text-sm text-slate-600">No employee record is linked to this account.</p> : null}
      <section className="rounded-lg border border-blue-100 bg-white p-4">
        <h2 className="mb-3 font-semibold text-blue-950">Payslips</h2>
        {payslips.length === 0 ? (
          <p className="text-sm text-slate-600">No payslips yet.</p>
        ) : (
          <ul className="flex flex-col gap-2 text-sm">
            {payslips.map((slip) => (
              <li key={slip.id}>
                <Link href={`/me/payslips/${slip.id}/pdf`} className="font-medium text-blue-800">
                  {slip.run.year}-{String(slip.run.month).padStart(2, "0")}
                </Link>{" "}
                · net {money(slip.net)}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="rounded-lg border border-blue-100 bg-white p-4">
        <h2 className="mb-3 font-semibold text-blue-950">Leave</h2>
        {leave.requests.length === 0 ? (
          <p className="text-sm text-slate-600">No requests yet.</p>
        ) : (
          <ul className="mb-4 flex flex-col gap-2 text-sm">
            {leave.requests.map((request) => (
              <li key={request.id}>
                {isLeaveType(request.type) ? leaveTypeLabels[request.type] : request.type} · {formatDay(request.startDate)} to {formatDay(request.endDate)} ·{" "}
                {leaveStatusLabels[request.status as "PENDING"] ?? request.status}
              </li>
            ))}
          </ul>
        )}
      </section>
      {leave.employee ? <LeaveForm back="/me" /> : null}
      {pending.length > 0 ? (
        <section className="rounded-lg border border-blue-100 bg-white p-4">
          <h2 className="mb-3 font-semibold text-blue-950">Leave to decide</h2>
          <ul className="flex flex-col gap-3 text-sm">
            {pending.map((request) => (
              <li key={request.id} className="flex flex-col gap-2">
                <p>
                  {request.employee.fullName} · {request.employee.department.name} · {isLeaveType(request.type) ? leaveTypeLabels[request.type] : request.type} ·{" "}
                  {formatDay(request.startDate)} to {formatDay(request.endDate)}
                </p>
                <DecideForm requestId={request.id} back="/me" />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
