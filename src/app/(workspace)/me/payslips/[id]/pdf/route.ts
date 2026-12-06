import { logAction } from "@/lib/audit";
import { hospitalName } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { money } from "../../../../(modules)/hr/money";
import { buildPayslipPdf } from "../../../../(modules)/hr/pdf";
import { getPayslip } from "../../../../(modules)/hr/records";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await context.params;
  const slip = await getPayslip(id);
  if (!slip || slip.employee.userId !== user.id) {
    return new Response("This payslip is no longer available.", { status: 404 });
  }
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "Payslip",
    entityId: slip.id,
    details: { scope: "pdf" },
  });
  const month = `${slip.run.year}-${String(slip.run.month).padStart(2, "0")}`;
  const pdf = buildPayslipPdf([
    { text: hospitalName },
    { heading: "Payslip", text: month },
    { heading: "Employee", text: `${slip.employee.fullName}, ${slip.employee.staffNumber}, ${slip.employee.department.name}` },
    { heading: "Job title", text: slip.employee.jobTitle },
    { heading: "Basic", text: money(slip.basicSalary) },
    { heading: "Allowances", text: money(slip.allowances) },
    { heading: "Overtime", text: money(slip.overtime) },
    { heading: "Deductions", text: money(slip.deductions) },
    { heading: "Unpaid leave", text: money(slip.unpaidLeave) },
    { heading: "Net", text: money(slip.net) },
  ]);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${slip.employee.staffNumber}-${month}.pdf"`,
    },
  });
}
