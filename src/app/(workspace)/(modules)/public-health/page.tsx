import Link from "next/link";
import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { requireModule } from "@/lib/session";
import { HealthMap } from "./map-view";
import { ageGroups, loadSurveillance } from "./surveillance";

export default function PublicHealthPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; group?: string; age?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <PublicHealth searchParams={searchParams} />
    </Suspense>
  );
}

function exportHref(format: "csv" | "fhir", from: string, to: string, group: string, age: string) {
  const params = new URLSearchParams({ format, from, to });
  if (group) params.set("group", group);
  if (age) params.set("age", age);
  return `/public-health/export?${params.toString()}`;
}

async function PublicHealth({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; group?: string; age?: string }>;
}) {
  const user = await requireModule("public-health");
  const query = await searchParams;
  const board = await loadSurveillance(query);
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "CaseReport",
    entityId: "list",
    details: { from: board.range.from, to: board.range.to, group: board.group, age: board.age },
  });

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-10">
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">Public health</h1>
        <p className="text-sm text-slate-600">
          Counts by home area. The map uses a stored point for each governorate, city, or district. Street addresses are not shown.
        </p>
      </div>
      <form method="get" className="flex flex-wrap items-end gap-3 rounded-lg border border-blue-100 bg-white p-4 text-sm">
        <label className="flex flex-col gap-1">
          From
          <input className="rounded-md border border-blue-200 px-2 py-1" type="date" name="from" defaultValue={board.range.from} />
        </label>
        <label className="flex flex-col gap-1">
          To
          <input className="rounded-md border border-blue-200 px-2 py-1" type="date" name="to" defaultValue={board.range.to} />
        </label>
        <label className="flex flex-col gap-1">
          ICD-10 group
          <select className="rounded-md border border-blue-200 px-2 py-1" name="group" defaultValue={board.group}>
            <option value="">All</option>
            {board.groups.map((item) => (
              <option key={item.prefix} value={item.prefix}>
                {item.prefix} {item.description}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          Age group
          <select className="rounded-md border border-blue-200 px-2 py-1" name="age" defaultValue={board.age}>
            <option value="">All</option>
            {ageGroups.map((band) => (
              <option key={band} value={band}>
                {band}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="rounded-md bg-blue-800 px-3 py-1.5 font-medium text-white">
          Apply
        </button>
        <Link href={`/public-health?from=${today}&to=${today}`} className="font-medium text-blue-800">
          Today
        </Link>
      </form>

      <section className="rounded-lg border border-blue-100 bg-white p-4">
        <h2 className="mb-3 font-semibold text-blue-950">Outbreak alerts</h2>
        <p className="mb-3 text-sm text-slate-600">
          A notifiable disease in one area alerts when this week&apos;s cases are above twice the weekly average of the previous four weeks.
        </p>
        {board.alerts.length === 0 ? (
          <p className="text-sm text-slate-600">No area is above the threshold this week.</p>
        ) : (
          <ul className="flex flex-col gap-2 text-sm">
            {board.alerts.map((alert) => (
              <li key={`${alert.disease}-${alert.area}`} className="rounded-md border border-amber-300 bg-amber-50 p-3">
                {alert.disease} · {alert.area} · {alert.thisWeek} this week · previous weekly average {alert.weeklyAverage}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-lg border border-blue-100 bg-white p-4">
        <h2 className="mb-3 font-semibold text-blue-950">Cases by area</h2>
        <HealthMap points={board.points} />
        {board.areaCounts.length === 0 ? null : (
          <table className="mt-4 w-full border-collapse text-left text-sm">
            <thead className="text-blue-950">
              <tr>
                <th className="px-2 py-2 font-medium">Area</th>
                <th className="px-2 py-2 font-medium">Cases</th>
              </tr>
            </thead>
            <tbody>
              {board.areaCounts.map((row) => (
                <tr key={row.label} className="border-t border-blue-50">
                  <td className="px-2 py-2">{row.label}</td>
                  <td className="px-2 py-2">{row.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="overflow-x-auto rounded-lg border border-blue-100 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4">
          <div>
            <h2 className="font-semibold text-blue-950">Notifiable case reports</h2>
            <p className="text-sm text-slate-600">De-identified reports for the Ministry of Health. Names and street addresses are not included.</p>
          </div>
          <p className="flex gap-3 text-sm">
            <a className="font-medium text-blue-800" href={exportHref("csv", board.range.from, board.range.to, board.group, board.age)}>
              CSV
            </a>
            <a className="font-medium text-blue-800" href={exportHref("fhir", board.range.from, board.range.to, board.group, board.age)}>
              FHIR
            </a>
          </p>
        </div>
        <p className="px-4 pt-3 text-sm text-slate-600">
          Watched codes: {board.diseases.map((disease) => `${disease.name} (${disease.prefix})`).join(", ")}.
        </p>
        {board.cases.length === 0 ? (
          <p className="px-4 py-3 text-sm text-slate-600">No notifiable cases in this range.</p>
        ) : (
          <table className="mt-2 w-full border-collapse text-left text-sm">
            <thead className="text-blue-950">
              <tr>
                {["Disease", "ICD-10", "Sex", "Age group", "Governorate", "City", "District", "Date"].map((header) => (
                  <th key={header} className="px-4 py-2 font-medium">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {board.cases.map((row) => (
                <tr key={row.id} className="border-t border-blue-50">
                  <td className="px-4 py-2">{row.disease}</td>
                  <td className="px-4 py-2">{row.code}</td>
                  <td className="px-4 py-2">{row.sex}</td>
                  <td className="px-4 py-2">{row.ageGroup}</td>
                  <td className="px-4 py-2">{row.governorate}</td>
                  <td className="px-4 py-2">{row.city}</td>
                  <td className="px-4 py-2">{row.district}</td>
                  <td className="px-4 py-2">{row.occurredOn}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
