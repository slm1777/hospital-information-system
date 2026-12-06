import Link from "next/link";

const links = [
  { id: "worklist", href: "/pharmacy", label: "Worklist" },
  { id: "formulary", href: "/pharmacy/formulary", label: "Formulary" },
  { id: "mar", href: "/pharmacy/mar", label: "Administration record" },
] as const;

export function PharmacyNav({ current }: { current: (typeof links)[number]["id"] }) {
  return (
    <nav className="flex flex-wrap gap-2" aria-label="Pharmacy">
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
