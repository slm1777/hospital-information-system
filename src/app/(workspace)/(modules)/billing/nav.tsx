import Link from "next/link";
import type { ReactNode } from "react";

const links = [
  { id: "reports", href: "/billing", label: "Reports" },
  { id: "prices", href: "/billing/prices", label: "Price list" },
  { id: "invoices", href: "/billing/invoices", label: "Invoices" },
  { id: "payers", href: "/billing/payers", label: "Payers" },
] as const;

export function BillingNav({ current }: { current: (typeof links)[number]["id"] | "invoice" }) {
  return (
    <nav className="flex flex-wrap gap-2" aria-label="Billing">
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

export function BillingFrame({ current, children }: { current: (typeof links)[number]["id"] | "invoice"; children: ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-6 py-10">
      <BillingNav current={current} />
      {children}
    </main>
  );
}
