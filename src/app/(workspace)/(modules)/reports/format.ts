import type { ReportTable } from "./types";

function csvCell(value: string | number) {
  const text = String(value);
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function toCsv(table: ReportTable) {
  const header = table.columns.map((column) => csvCell(column.label)).join(",");
  const lines = table.rows.map((row) => table.columns.map((column) => csvCell(row[column.key] ?? "")).join(","));
  return `\uFEFF${[header, ...lines].join("\r\n")}`;
}

function xml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function cell(value: string | number) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return `<Cell><Data ss:Type="Number">${value}</Data></Cell>`;
  }
  return `<Cell><Data ss:Type="String">${xml(String(value))}</Data></Cell>`;
}

export function toExcel(table: ReportTable) {
  const header = `<Row>${table.columns.map((column) => cell(column.label)).join("")}</Row>`;
  const body = table.rows
    .map((row) => `<Row>${table.columns.map((column) => cell(row[column.key] ?? "")).join("")}</Row>`)
    .join("");
  return `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
<Worksheet ss:Name="Report"><Table>${header}${body}</Table></Worksheet>
</Workbook>`;
}
