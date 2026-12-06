import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { formatDay } from "../dates";
import { DecideForm, LeaveForm } from "../forms";
import { isLeaveType, leaveStatusLabels, leaveTypeLabels } from "../labels";
import { HrFrame } from "../nav";
import { listLeave } from "../records";

export default function LeavePage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Leave />
    </Suspense>
  );
}

async function Leave() {
  const user = await requireModule("hr");
  const [requests, employees] = await Promise.all([
    listLeave(),
    prisma.employee.findMany({ where: { active: true }, orderBy: { fullName: "asc" }, select: { id: true, fullName: true } }),
  ]);
  await logAction({ userId: user.id, action: "VIEW", entity: "LeaveRequest", entityId: "list" });
  return (
    <HrFrame current="leave">
      <h1 className="text-2xl font-semibold text-blue-950">Leave</h1>
      <ul className="flex flex-col gap-3 rounded-lg border border-blue-100 bg-white p-4 text-sm">
        {requests.length === 0 ? <li className="text-slate-600">No leave requests yet.</li> : null}
        {requests.map((request) => {
          const canDecide =
            request.status === "PENDING" &&
            request.employee.userId !== user.id &&
            (user.role === "ADMIN" || request.employee.department.headUserId === user.id);
          return (
            <li key={request.id} className="flex flex-col gap-2 border-t border-blue-50 pt-3 first:border-0 first:pt-0">
              <p>
                {request.employee.fullName} · {request.employee.department.name} · {isLeaveType(request.type) ? leaveTypeLabels[request.type] : request.type} ·{" "}
                {formatDay(request.startDate)} to {formatDay(request.endDate)} · {leaveStatusLabels[request.status as "PENDING"] ?? request.status}
              </p>
              <p className="text-slate-600">{request.reason}</p>
              {canDecide ? <DecideForm requestId={request.id} back="/hr/leave" /> : null}
            </li>
          );
        })}
      </ul>
      <LeaveForm back="/hr/leave" employees={employees} />
    </HrFrame>
  );
}
