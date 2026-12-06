import Link from "next/link";
import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { PayrollForm } from "./form";
import { HrFrame } from "../nav";
import { listRuns } from "../records";

export default function PayrollPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Payroll />
    </Suspense>
  );
}

async function Payroll() {
  const user = await requireModule("hr");
  const now = new Date();
  const [runs, employees] = await Promise.all([
    listRuns(),
    prisma.employee.findMany({
      where: { active: true },
      orderBy: { fullName: "asc" },
      select: { id: true, fullName: true, department: { select: { name: true } } },
    }),
  ]);
  await logAction({ userId: user.id, action: "VIEW", entity: "PayrollRun", entityId: "list" });
  return (
    <HrFrame current="payroll">
      <h1 className="text-2xl font-semibold text-blue-950">Payroll</h1>
      <ul className="flex flex-col gap-2 text-sm">
        {runs.map((run) => (
          <li key={run.id}>
            <Link href={`/hr/payroll/${run.id}`} className="font-medium text-blue-800">
              {run.year}-{String(run.month).padStart(2, "0")}
            </Link>{" "}
            · {run._count.payslips} payslips
          </li>
        ))}
      </ul>
      <PayrollForm year={now.getFullYear()} month={now.getMonth() + 1} employees={employees} />
    </HrFrame>
  );
}
