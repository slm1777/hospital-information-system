import Link from "next/link";
import type { ReactNode } from "react";

const links = [
  { id: "alerts", href: "/hr", label: "Alerts" },
  { id: "staff", href: "/hr/employees", label: "Staff" },
  { id: "roster", href: "/hr/roster", label: "Roster" },
  { id: "attendance", href: "/hr/attendance", label: "Attendance" },
  { id: "leave", href: "/hr/leave", label: "Leave" },
  { id: "payroll", href: "/hr/payroll", label: "Payroll" },
  { id: "jobs", href: "/hr/jobs", label: "Recruitment" },
  { id: "training", href: "/hr/training", label: "Training" },
] as const;

export function HrNav({ current }: { current: (typeof links)[number]["id"] }) {
  return (
    <nav className="flex flex-wrap gap-2" aria-label="HR">
      {links.map((link) => (
        <Link
          key={link.id}
          href={link.href}
          className={`rounded-lg px-3 py-1.5 text-sm ${link.id === current ? "bg-blue-800 text-white" : "border border-blue-200 bg-white text-blue-900"}`}
          aria-current={link.id === current ? "page" : undefined}
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}

export function HrFrame({ current, children }: { current: (typeof links)[number]["id"]; children: ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-6 py-10">
      <HrNav current={current} />
      {children}
    </main>
  );
}
