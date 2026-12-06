import Link from "next/link";
import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { requireModule } from "@/lib/session";
import { ChartPanel } from "./charts";
import { loadDashboard } from "./query";
import { reportRange } from "./range";
import type { ReportTable } from "./types";

export default function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Dashboard searchParams={searchParams} />
    </Suspense>
  );
}

function exportHref(table: ReportTable, format: "csv" | "xls", from: string, to: string) {
  const params = new URLSearchParams({ table: table.id, format, from, to });
  return `/reports/export?${params.toString()}`;
}

async function Dashboard({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const user = await requireModule("reports");
  const query = await searchParams;
  const range = reportRange(query.from, query.to);
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
  const dashboard = await loadDashboard(user.role, range);
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "Report",
    entityId: "dashboard",
    details: { from: range.from, to: range.to, sections: dashboard.groups.map((group) => group.id) },
  });

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-10">
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">Reports</h1>
        <p className="text-sm text-slate-600">Figures for management decisions. The range defaults to this month.</p>
      </div>
      <form method="get" className="flex flex-wrap items-end gap-3 rounded-lg border border-blue-100 bg-white p-4 text-sm">
        <label className="flex flex-col gap-1">
          From
          <input className="rounded-md border border-blue-200 px-2 py-1" type="date" name="from" defaultValue={range.from} />
        </label>
        <label className="flex flex-col gap-1">
          To
          <input className="rounded-md border border-blue-200 px-2 py-1" type="date" name="to" defaultValue={range.to} />
        </label>
        <button type="submit" className="rounded-md bg-blue-800 px-3 py-1.5 font-medium text-white">
          Apply
        </button>
        <Link href={`/reports?from=${today}&to=${today}`} className="font-medium text-blue-800">
          Today
        </Link>
        <Link href={`/reports?from=${monthStart}&to=${today}`} className="font-medium text-blue-800">
          This month
        </Link>
      </form>

      {dashboard.groups.map((group) => (
        <section key={group.id} className="flex flex-col gap-4">
          <div>
            <h2 className="text-xl font-semibold text-blue-950">{group.title}</h2>
            <p className="text-sm text-slate-600">{group.note}</p>
          </div>
          {group.cards.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {group.cards.map((card) => (
                <article key={card.label} className="rounded-lg border border-blue-100 bg-white p-4">
                  <p className="text-sm text-slate-600">{card.label}</p>
                  <p className="mt-1 text-2xl font-semibold text-blue-950">{card.value}</p>
                </article>
              ))}
            </div>
          ) : null}
          {group.charts.map((chart) => (
            <article key={chart.title} className="rounded-lg border border-blue-100 bg-white p-4">
              <h3 className="mb-3 font-semibold text-blue-950">{chart.title}</h3>
              <ChartPanel chart={chart} />
            </article>
          ))}
          {group.tables.map((item) => (
            <article key={item.id} className="overflow-x-auto rounded-lg border border-blue-100 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4">
                <h3 className="font-semibold text-blue-950">{item.title}</h3>
                <p className="flex gap-3 text-sm">
                  <a href={exportHref(item, "csv", range.from, range.to)} className="font-medium text-blue-800">
                    CSV
                  </a>
                  <a href={exportHref(item, "xls", range.from, range.to)} className="font-medium text-blue-800">
                    Excel
                  </a>
                </p>
              </div>
              {item.rows.length === 0 ? (
                <p className="px-4 py-3 text-sm text-slate-600">No rows in this range.</p>
              ) : (
                <table className="mt-2 w-full border-collapse text-left text-sm">
                  <thead className="text-blue-950">
                    <tr>
                      {item.columns.map((column) => (
                        <th key={column.key} className="px-4 py-2 font-medium">
                          {column.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {item.rows.map((row, index) => (
                      <tr key={`${item.id}-${index}`} className="border-t border-blue-50">
                        {item.columns.map((column) => (
                          <td key={column.key} className="px-4 py-2">
                            {row[column.key] ?? ""}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </article>
          ))}
        </section>
      ))}
    </main>
  );
}
