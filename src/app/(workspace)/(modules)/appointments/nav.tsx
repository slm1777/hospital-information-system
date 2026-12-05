import Link from "next/link";

const links = [
  { href: "/appointments", label: "Overview" },
  { href: "/appointments/book", label: "Book" },
  { href: "/appointments/today", label: "Today" },
  { href: "/appointments/mine", label: "My patients" },
  { href: "/appointments/calendar", label: "Calendar" },
  { href: "/appointments/schedules", label: "Schedules" },
];

export function AppointmentNav({ current }: { current: string }) {
  return (
    <nav className="flex gap-2 overflow-x-auto border-b border-blue-100 pb-2 text-sm" aria-label="Appointment sections">
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className={`shrink-0 rounded-md px-3 py-1.5 ${
            current === link.href ? "bg-blue-700 font-medium text-white" : "text-blue-900"
          }`}
          aria-current={current === link.href ? "page" : undefined}
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
