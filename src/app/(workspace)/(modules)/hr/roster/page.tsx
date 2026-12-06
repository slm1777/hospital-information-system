import Link from "next/link";
import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { requireModule } from "@/lib/session";
import { addDays, formatDay, parseDay, startOfWeek } from "../dates";
import { ShiftForm } from "../forms";
import { isSlot, slotLabels } from "../labels";
import { HrFrame } from "../nav";
import { listDepartments, weekRoster } from "../records";

export default function RosterPage({ searchParams }: { searchParams: Promise<{ department?: string; week?: string }> }) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Roster searchParams={searchParams} />
    </Suspense>
  );
}

async function Roster({ searchParams }: { searchParams: Promise<{ department?: string; week?: string }> }) {
  const user = await requireModule("hr");
  const query = await searchParams;
  const departments = await listDepartments();
  const departmentId = query.department && departments.some((department) => department.id === query.department) ? query.department : departments[0]?.id;
  const requested = query.week ? parseDay(query.week) : null;
  const week = startOfWeek(requested ?? new Date(Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate())));
  if (!departmentId) {
    return (
      <HrFrame current="roster">
        <p className="text-sm text-slate-600">Add a department before building a roster.</p>
      </HrFrame>
    );
  }
  const roster = await weekRoster(departmentId, week);
  await logAction({ userId: user.id, action: "VIEW", entity: "Shift", entityId: "week", details: { departmentId } });
  const days = Array.from({ length: 7 }, (_, index) => addDays(roster.start, index));
  const previous = formatDay(addDays(roster.start, -7));
  const next = formatDay(addDays(roster.start, 7));
  return (
    <HrFrame current="roster">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-blue-950">Duty roster</h1>
        <div className="flex gap-3 text-sm">
          <Link className="font-medium text-blue-800" href={`/hr/roster?department=${departmentId}&week=${previous}`}>
            Previous week
          </Link>
          <Link className="font-medium text-blue-800" href={`/hr/roster?department=${departmentId}&week=${next}`}>
            Next week
          </Link>
        </div>
      </div>
      <form className="flex flex-wrap gap-2" action="/hr/roster">
        <input type="hidden" name="week" value={formatDay(roster.start)} />
        <select className="h-9 rounded-lg border border-blue-100 bg-white px-3 text-sm" name="department" defaultValue={departmentId}>
          {departments.map((department) => (
            <option key={department.id} value={department.id}>
              {department.name}
            </option>
          ))}
        </select>
        <button type="submit" className="h-9 rounded-lg bg-blue-700 px-3 text-sm font-medium text-white">
          Show
        </button>
      </form>
      {roster.doubles.length > 0 ? (
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
          Scheduled twice: {roster.doubles.map((row) => `${row.name} on ${row.date}`).join("; ")}
        </p>
      ) : null}
      <div className="overflow-x-auto rounded-lg border border-blue-100 bg-white">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-blue-50 text-blue-950">
            <tr>
              <th className="px-3 py-2 font-medium">Employee</th>
              {days.map((day) => (
                <th key={formatDay(day)} className="px-3 py-2 font-medium">
                  {formatDay(day).slice(5)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {roster.employees.map((employee) => (
              <tr key={employee.id} className="border-t border-blue-50">
                <td className="px-3 py-2">{employee.fullName}</td>
                {days.map((day) => {
                  const slots = roster.shifts.filter((shift) => shift.employeeId === employee.id && formatDay(shift.date) === formatDay(day));
                  return (
                    <td key={formatDay(day)} className={`px-3 py-2 ${slots.length > 1 ? "bg-amber-50" : ""}`}>
                      {slots.map((shift) => (isSlot(shift.slot) ? slotLabels[shift.slot] : shift.slot)).join(", ")}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ShiftForm departmentId={departmentId} week={formatDay(roster.start)} employees={roster.employees} />
    </HrFrame>
  );
}
