import Link from "next/link";

const links = [
  { href: "/admissions", label: "Census" },
  { href: "/admissions/board", label: "Bed board" },
  { href: "/admissions/admit", label: "Admit" },
];

export function AdmissionNav({ current }: { current: string }) {
  return (
    <nav className="flex flex-wrap gap-2" aria-label="Admissions">
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className={`rounded-md px-3 py-1.5 text-sm ${
            current === link.href ? "bg-blue-700 text-white" : "border border-blue-100 text-blue-900"
          }`}
          aria-current={current === link.href ? "page" : undefined}
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
