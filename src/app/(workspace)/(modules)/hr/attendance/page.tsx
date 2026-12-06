import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { formatDay } from "../dates";
import { AttendanceForm } from "../forms";
import { attendanceLabels, isAttendance } from "../labels";
import { HrFrame } from "../nav";

export default function AttendancePage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Attendance />
    </Suspense>
  );
}

async function Attendance() {
  const user = await requireModule("hr");
  const [employees, rows] = await Promise.all([
    prisma.employee.findMany({ where: { active: true }, orderBy: { fullName: "asc" }, select: { id: true, fullName: true } }),
    prisma.attendanceDay.findMany({
      orderBy: { date: "desc" },
      take: 30,
      include: { employee: { select: { fullName: true } } },
    }),
  ]);
  await logAction({ userId: user.id, action: "VIEW", entity: "AttendanceDay", entityId: "list" });
  return (
    <HrFrame current="attendance">
      <h1 className="text-2xl font-semibold text-blue-950">Attendance</h1>
      <AttendanceForm employees={employees} />
      <ul className="flex flex-col gap-2 rounded-lg border border-blue-100 bg-white p-4 text-sm">
        {rows.length === 0 ? <li className="text-slate-600">No attendance yet.</li> : null}
        {rows.map((row) => (
          <li key={row.id}>
            {formatDay(row.date)} · {row.employee.fullName} · {isAttendance(row.status) ? attendanceLabels[row.status] : row.status}
            {row.overtimeHours > 0 ? ` · overtime ${row.overtimeHours} h` : ""}
          </li>
        ))}
      </ul>
    </HrFrame>
  );
}
