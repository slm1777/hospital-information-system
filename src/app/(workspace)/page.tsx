import Link from "next/link";
import { Suspense } from "react";
import { DatabaseStatus } from "@/components/database-status";
import { hospitalName, navigationForRole, roleLabels } from "@/lib/permissions";
import { requireUser } from "@/lib/session";

export default function HomePage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Home />
    </Suspense>
  );
}

async function Home() {
  const user = await requireUser();
  const sections = navigationForRole(user.role);

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold text-blue-950">{hospitalName}</h1>
        <p className="text-sm text-slate-600">
          {user.name ?? user.email} · {roleLabels[user.role]}
        </p>
        <DatabaseStatus />
      </div>
      <div className="overflow-x-auto rounded-lg border border-blue-100 bg-white">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-blue-50 text-blue-950">
            <tr>
              <th className="px-4 py-2 font-medium">Section</th>
              <th className="px-4 py-2 font-medium">Module</th>
              <th className="px-4 py-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {sections.flatMap((section) =>
              section.items.map((item) => (
                <tr key={item.href} className="border-t border-blue-50">
                  <td className="px-4 py-2 text-slate-600">{section.label}</td>
                  <td className="px-4 py-2">
                    <Link href={item.href} className="font-medium text-blue-800">
                      {item.label}
                    </Link>
                  </td>
                  <td className="px-4 py-2">
                    {item.module === "admin" ||
                    item.module === "patients" ||
                    item.module === "emr" ||
                    item.module === "appointments" ||
                    item.module === "admissions" ||
                    item.module === "orders" ||
                    item.module === "laboratory" ||
                    item.module === "radiology" ||
                    item.module === "pacs" ||
                    item.module === "cdss" ||
                    item.module === "pharmacy" ||
                    item.module === "inventory" ||
                    item.module === "billing" ||
                    item.module === "hr" ||
                    item.module === "reports" ||
                    item.module === "public-health"
                      ? "Available"
                      : "Coming soon"}
                  </td>
                </tr>
              )),
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
