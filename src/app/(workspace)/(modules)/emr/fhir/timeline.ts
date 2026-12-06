import { hospitalName } from "@/lib/permissions";
import { encounterTypeLabels } from "../schema";
import type { LocalChart } from "./chart";

export type TimelineEvent = {
  id: string;
  at: string | null;
  source: string;
  local: boolean;
  kind: string;
  summary: string;
};

function stamp(value: Date | null) {
  return value ? value.toISOString() : null;
}

function dayLabel(value: string | null) {
  return value ? value.slice(0, 10) : null;
}

export function timelineEvents(
  chart: LocalChart,
  external: { id: string; facilityName: string; resourceType: string; occurredAt: Date | null; summary: string }[],
) {
  const events: TimelineEvent[] = [];
  for (const encounter of chart.encounters) {
    const complaint = encounter.chiefComplaint ? ` · ${encounter.chiefComplaint}` : "";
    events.push({
      id: `encounter-${encounter.id}`,
      at: stamp(encounter.visitDate),
      source: hospitalName,
      local: true,
      kind: "Encounter",
      summary: `${encounterTypeLabels[encounter.type]} visit${complaint}`,
    });
    for (const diagnosis of encounter.diagnoses) {
      events.push({
        id: `condition-${diagnosis.id}`,
        at: stamp(encounter.visitDate),
        source: hospitalName,
        local: true,
        kind: "Condition",
        summary: `${diagnosis.code} ${diagnosis.icd10.description}`,
      });
    }
    const readings = [
      encounter.temperature !== null ? `temperature ${encounter.temperature}` : "",
      encounter.heartRate !== null ? `heart rate ${encounter.heartRate}` : "",
      encounter.bloodPressure ? `blood pressure ${encounter.bloodPressure}` : "",
      encounter.oxygenSaturation !== null ? `oxygen ${encounter.oxygenSaturation}%` : "",
    ].filter(Boolean);
    if (readings.length > 0) {
      events.push({
        id: `vital-${encounter.id}`,
        at: stamp(encounter.visitDate),
        source: hospitalName,
        local: true,
        kind: "Observation",
        summary: readings.join(", "),
      });
    }
  }
  for (const problem of chart.problems) {
    events.push({
      id: `problem-${problem.id}`,
      at: stamp(problem.createdAt),
      source: hospitalName,
      local: true,
      kind: "Condition",
      summary: `${problem.name} · ${problem.status === "ACTIVE" ? "active" : "resolved"}`,
    });
  }
  for (const medication of chart.medications) {
    events.push({
      id: `med-${medication.id}`,
      at: stamp(medication.startDate),
      source: hospitalName,
      local: true,
      kind: "MedicationRequest",
      summary: `${medication.drug} ${medication.dose}`,
    });
  }
  for (const allergy of chart.allergies) {
    events.push({
      id: `allergy-${allergy.id}`,
      at: stamp(allergy.createdAt),
      source: hospitalName,
      local: true,
      kind: "AllergyIntolerance",
      summary: allergy.allergen,
    });
  }
  for (const immunization of chart.immunizations) {
    events.push({
      id: `immunization-${immunization.id}`,
      at: stamp(immunization.date),
      source: hospitalName,
      local: true,
      kind: "Immunization",
      summary: immunization.vaccine,
    });
  }
  for (const order of chart.orders) {
    if (order.labResult?.releasedAt && order.labTest) {
      events.push({
        id: `lab-${order.labResult.id}`,
        at: stamp(order.labResult.releasedAt),
        source: hospitalName,
        local: true,
        kind: "Observation",
        summary: `${order.labTest.name} ${order.labResult.value} ${order.labResult.unit}`,
      });
    }
    if (order.radiologyStudy?.report?.state === "FINAL" && order.radiologyExam) {
      events.push({
        id: `report-${order.radiologyStudy.report.id}`,
        at: stamp(order.radiologyStudy.report.signedAt ?? order.radiologyStudy.report.authoredAt),
        source: hospitalName,
        local: true,
        kind: "DiagnosticReport",
        summary: order.radiologyExam.name,
      });
    }
    if (order.radiologyStudy?.pacsStudy) {
      events.push({
        id: `image-${order.radiologyStudy.pacsStudy.id}`,
        at: stamp(order.radiologyStudy.pacsStudy.studyDate),
        source: hospitalName,
        local: true,
        kind: "ImagingStudy",
        summary: `${order.radiologyStudy.pacsStudy.modality} ${order.radiologyStudy.pacsStudy.bodyPart}`,
      });
    }
  }
  for (const record of external) {
    events.push({
      id: record.id,
      at: stamp(record.occurredAt),
      source: record.facilityName,
      local: false,
      kind: record.resourceType,
      summary: record.summary,
    });
  }
  events.sort((left, right) => {
    if (left.at === right.at) {
      return left.summary.localeCompare(right.summary);
    }
    if (!left.at) {
      return 1;
    }
    if (!right.at) {
      return -1;
    }
    return left.at < right.at ? 1 : -1;
  });
  return events.map((event) => ({ ...event, at: dayLabel(event.at) }));
}
