import { logAction } from "@/lib/audit";
import { canAccessModule } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { loadSurveillance, type CaseRow } from "../surveillance";

function csvCell(value: string) {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

function toCsv(rows: CaseRow[]) {
  const header = ["Case", "Disease", "ICD-10", "Sex", "Age group", "Governorate", "City", "District", "Date"];
  const lines = rows.map((row) =>
    [row.id, row.disease, row.code, row.sex, row.ageGroup, row.governorate, row.city, row.district, row.occurredOn]
      .map(csvCell)
      .join(","),
  );
  return `\uFEFF${[header.join(","), ...lines].join("\r\n")}`;
}

function gender(sex: string) {
  if (sex === "Female") return "female";
  if (sex === "Male") return "male";
  return "unknown";
}

function toFhir(rows: CaseRow[]) {
  return {
    resourceType: "Bundle",
    type: "collection",
    timestamp: new Date().toISOString(),
    entry: rows.map((row) => ({
      fullUrl: `urn:uuid:${row.id}`,
      resource: {
        resourceType: "Condition",
        id: row.id,
        clinicalStatus: { coding: [{ system: "http://terminology.hl7.org/CodeSystem/condition-clinical", code: "active" }] },
        code: { coding: [{ system: "http://hl7.org/fhir/sid/icd-10", code: row.code, display: row.disease }] },
        onsetDateTime: row.occurredOn,
        subject: { reference: `#person-${row.id}` },
        contained: [
          {
            resourceType: "Patient",
            id: `person-${row.id}`,
            gender: gender(row.sex),
            extension: [
              {
                url: "http://teaching-hospital.example/fhir/StructureDefinition/age-group",
                valueString: row.ageGroup,
              },
            ],
            address: [
              {
                state: row.governorate,
                city: row.city,
                district: row.district,
              },
            ],
          },
        ],
      },
    })),
  };
}

export async function GET(request: Request) {
  const user = await requireUser();
  if (!canAccessModule(user.role, "public-health")) {
    return Response.json({ error: "Access denied" }, { status: 403 });
  }
  const url = new URL(request.url);
  const format = url.searchParams.get("format");
  const board = await loadSurveillance({
    from: url.searchParams.get("from") ?? undefined,
    to: url.searchParams.get("to") ?? undefined,
    group: url.searchParams.get("group") ?? undefined,
    age: url.searchParams.get("age") ?? undefined,
  });
  if (format !== "csv" && format !== "fhir") {
    return Response.json({ error: "Unknown export" }, { status: 404 });
  }
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "CaseReport",
    entityId: "export",
    details: { format, from: board.range.from, to: board.range.to },
  });
  if (format === "csv") {
    return new Response(toCsv(board.cases), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="notifiable-cases.csv"',
      },
    });
  }
  return Response.json(toFhir(board.cases), {
    headers: { "Content-Disposition": 'attachment; filename="notifiable-cases.json"' },
  });
}
