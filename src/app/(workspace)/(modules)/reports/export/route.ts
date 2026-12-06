import { logAction } from "@/lib/audit";
import { canAccessModule } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { toCsv, toExcel } from "../format";
import { findTable, loadDashboard } from "../query";
import { reportRange } from "../range";

export async function GET(request: Request) {
  const user = await requireUser();
  if (!canAccessModule(user.role, "reports")) {
    return Response.json({ error: "Access denied" }, { status: 403 });
  }
  const url = new URL(request.url);
  const format = url.searchParams.get("format");
  const tableId = url.searchParams.get("table") ?? "";
  const range = reportRange(url.searchParams.get("from") ?? undefined, url.searchParams.get("to") ?? undefined);
  const dashboard = await loadDashboard(user.role, range);
  const table = findTable(dashboard.groups, tableId);
  if (!table || (format !== "csv" && format !== "xls")) {
    return Response.json({ error: "Unknown report" }, { status: 404 });
  }
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "Report",
    entityId: table.id,
    details: { format, from: range.from, to: range.to },
  });
  if (format === "csv") {
    return new Response(toCsv(table), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${table.id}.csv"`,
      },
    });
  }
  return new Response(toExcel(table), {
    headers: {
      "Content-Type": "application/vnd.ms-excel",
      "Content-Disposition": `attachment; filename="${table.id}.xls"`,
    },
  });
}
