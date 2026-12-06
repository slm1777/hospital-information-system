import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { logAction } from "@/lib/audit";
import { requireModule } from "@/lib/session";
import { money } from "../../money";
import { HrFrame } from "../../nav";
import { getRun } from "../../records";

export default function PayrollRunPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Run params={params} />
    </Suspense>
  );
}

async function Run({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireModule("hr");
  const { id } = await params;
  const loaded = await getRun(id);
  if (!loaded) {
    notFound();
  }
  await logAction({ userId: user.id, action: "VIEW", entity: "PayrollRun", entityId: loaded.run.id });
  return (
    <HrFrame current="payroll">
      <h1 className="text-2xl font-semibold text-blue-950">
        Payroll {loaded.run.year}-{String(loaded.run.month).padStart(2, "0")}
      </h1>
      <section className="rounded-lg border border-blue-100 bg-white p-4">
        <h2 className="mb-3 font-semibold text-blue-950">Summary by department</h2>
        <ul className="flex flex-col gap-1 text-sm">
          {loaded.summary.map(([name, row]) => (
            <li key={name}>
              {name}: {row.count} · {money(row.net)}
            </li>
          ))}
        </ul>
      </section>
      <ul className="flex flex-col gap-2 text-sm">
        {loaded.run.payslips.map((slip) => (
          <li key={slip.id}>
            <Link href={`/hr/payslips/${slip.id}/pdf`} className="font-medium text-blue-800">
              {slip.employee.fullName}
            </Link>{" "}
            · {slip.employee.department.name} · net {money(slip.net)}
          </li>
        ))}
      </ul>
    </HrFrame>
  );
}
