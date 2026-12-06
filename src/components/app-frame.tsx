"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { ReactNode } from "react";
import { SignOutButton } from "@/components/sign-out-button";
import type { NavItem } from "@/lib/permissions";

export function AppFrame({
  hospitalName,
  userName,
  roleLabel,
  sections,
  canSearchPatients,
  alerts,
  children,
}: {
  hospitalName: string;
  userName: string;
  roleLabel: string;
  sections: { label: string; items: NavItem[] }[];
  canSearchPatients: boolean;
  alerts?: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  function isActive(href: string) {
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <div className="flex min-h-full flex-1 bg-slate-50 text-slate-900">
      {open ? (
        <button
          type="button"
          className="fixed inset-0 z-30 bg-slate-900/40 md:hidden"
          aria-label="Close menu"
          onClick={() => setOpen(false)}
        />
      ) : null}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-blue-100 bg-white transition-transform md:static md:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-blue-100 px-4">
          <Link href="/" className="text-sm font-semibold text-blue-900">
            {hospitalName}
          </Link>
          <button
            type="button"
            className="rounded-md p-1 text-blue-900 md:hidden"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
          >
            <X className="size-4" />
          </button>
        </div>
        <nav className="flex flex-1 flex-col gap-6 overflow-y-auto px-3 py-4">
          {sections.map((section) => (
            <div key={section.label} className="flex flex-col gap-1">
              <p className="px-2 text-xs font-semibold tracking-wide text-blue-800/70 uppercase">
                {section.label}
              </p>
              {section.items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={`rounded-md px-2 py-1.5 text-sm ${
                    isActive(item.href)
                      ? "bg-blue-700 font-medium text-white"
                      : "text-slate-700 hover:bg-blue-50"
                  }`}
                  aria-current={isActive(item.href) ? "page" : undefined}
                >
                  {item.label}
                </Link>
              ))}
            </div>
          ))}
        </nav>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-blue-100 bg-white px-4">
          <button
            type="button"
            className="rounded-md p-1 text-blue-900 md:hidden"
            aria-label="Open menu"
            onClick={() => setOpen(true)}
          >
            <Menu className="size-5" />
          </button>
          <p className="hidden shrink-0 text-sm font-semibold text-blue-900 sm:block">
            {hospitalName}
          </p>
          <form action="/patients" method="get" className="min-w-0 flex-1" role="search">
            <input
              type="search"
              name="q"
              placeholder="Search patients"
              aria-label="Patient search"
              disabled={!canSearchPatients}
              className="h-9 w-full rounded-md border border-blue-100 bg-slate-50 px-3 text-sm outline-none placeholder:text-slate-400 focus:border-blue-400 disabled:cursor-not-allowed disabled:opacity-60"
            />
          </form>
          {alerts}
          <Link href="/inbox" className="shrink-0 text-sm font-medium text-blue-800">
            Inbox
          </Link>
          <Link href="/me" className="shrink-0 text-sm font-medium text-blue-800">
            My record
          </Link>
          <div className="min-w-0 text-right">
            <p className="truncate text-sm font-medium">{userName}</p>
            <p className="truncate text-xs text-slate-500">{roleLabel}</p>
          </div>
          <SignOutButton />
        </header>
        <div className="flex-1">{children}</div>
      </div>
    </div>
  );
}
