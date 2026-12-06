import { ageParts } from "./age";
import { includesDrug } from "./drugs";
import type { CdssFacts } from "./types";

const childhoodVaccines: {
  id: string;
  label: string;
  names: string[];
  doses: { byMonths: number; count: number }[];
}[] = [
  { id: "hepb", label: "Hepatitis B", names: ["hepatitis b", "hepb", "hbv"], doses: [{ byMonths: 1, count: 1 }, { byMonths: 6, count: 3 }] },
  {
    id: "dtp",
    label: "DTP",
    names: ["dtp", "dtap", "dpt", "pentavalent"],
    doses: [
      { byMonths: 2, count: 1 },
      { byMonths: 4, count: 2 },
      { byMonths: 6, count: 3 },
      { byMonths: 18, count: 4 },
    ],
  },
  {
    id: "polio",
    label: "Polio",
    names: ["polio", "ipv", "opv"],
    doses: [
      { byMonths: 2, count: 1 },
      { byMonths: 4, count: 2 },
      { byMonths: 6, count: 3 },
    ],
  },
  {
    id: "mmr",
    label: "MMR",
    names: ["mmr", "measles"],
    doses: [
      { byMonths: 12, count: 1 },
      { byMonths: 72, count: 2 },
    ],
  },
];

function recordedDoses(facts: CdssFacts, names: string[]) {
  const matched = facts.immunizations.filter((row) =>
    names.some((name) => row.vaccine.toLowerCase().includes(name)),
  );
  const highestNumber = matched.reduce((max, row) => Math.max(max, row.doseNumber), 0);
  return Math.max(matched.length, highestNumber);
}

export function immunizationAlerts(facts: CdssFacts) {
  const age = ageParts(facts.dateOfBirth, facts.now);
  const hits: { key: string; severity: "info"; message: string; suggestedAction: string }[] = [];
  if (age.years < 18) {
    for (const vaccine of childhoodVaccines) {
      const expected = vaccine.doses.filter((dose) => age.months >= dose.byMonths).at(-1);
      if (!expected) {
        continue;
      }
      const recorded = recordedDoses(facts, vaccine.names);
      if (recorded >= expected.count) {
        continue;
      }
      hits.push({
        key: `immunization-reminder:${vaccine.id}`,
        severity: "info",
        message: `${vaccine.label} is overdue: ${expected.count} dose${expected.count === 1 ? "" : "s"} expected by this age, and ${recorded} recorded.`,
        suggestedAction: "Offer the overdue vaccine, or record it if it was given elsewhere.",
      });
    }
  }
  if (age.years >= 65) {
    const cutoff = new Date(facts.now);
    cutoff.setFullYear(cutoff.getFullYear() - 1);
    const recent = facts.immunizations.some(
      (row) => row.date >= cutoff && ["influenza", "flu"].some((name) => row.vaccine.toLowerCase().includes(name)),
    );
    if (!recent) {
      hits.push({
        key: "immunization-reminder:influenza",
        severity: "info",
        message: "Influenza vaccine is overdue for this age.",
        suggestedAction: "Offer the seasonal influenza vaccine, or record it if it was given elsewhere.",
      });
    }
  }
  return hits;
}

function matchesPrefix(code: string, prefix: string) {
  return code === prefix || code.startsWith(`${prefix}.`);
}

function recentLab(facts: CdssFacts, codes: string[], since: Date) {
  return facts.labs.some(
    (lab) => codes.includes(lab.code) && lab.status !== "CANCELLED" && lab.orderedAt >= since,
  );
}

const expectations: {
  id: string;
  prefixes: string[];
  testCodes: string[];
  withinDays: number;
  acuteDays?: number;
  label: string;
}[] = [
  { id: "diabetes-hba1c", prefixes: ["E10", "E11"], testCodes: ["HBA1C"], withinDays: 180, label: "HbA1c" },
  { id: "pneumonia-count", prefixes: ["J18"], testCodes: ["WBC", "CRP"], withinDays: 14, acuteDays: 14, label: "a white cell count or CRP" },
  { id: "hypertension-creatinine", prefixes: ["I10"], testCodes: ["CREAT"], withinDays: 365, label: "creatinine" },
];

export function followUpAlerts(facts: CdssFacts) {
  const hits: { key: string; severity: "info"; message: string; suggestedAction: string }[] = [];
  for (const expectation of expectations) {
    const matched = facts.diagnoses.filter((diagnosis) =>
      expectation.prefixes.some((prefix) => matchesPrefix(diagnosis.code, prefix)),
    );
    if (matched.length === 0) {
      continue;
    }
    const latest = matched.reduce((best, diagnosis) => (diagnosis.createdAt > best.createdAt ? diagnosis : best));
    if (expectation.acuteDays !== undefined) {
      const ageDays = (facts.now.getTime() - latest.createdAt.getTime()) / 86_400_000;
      if (ageDays > expectation.acuteDays) {
        continue;
      }
      if (recentLab(facts, expectation.testCodes, latest.createdAt)) {
        continue;
      }
    } else {
      const since = new Date(facts.now.getTime() - expectation.withinDays * 86_400_000);
      if (recentLab(facts, expectation.testCodes, since)) {
        continue;
      }
    }
    hits.push({
      key: `follow-up-lab:${expectation.id}`,
      severity: "info",
      message: `${expectation.label} has not been ordered for this diagnosis.`,
      suggestedAction: "Order the follow-up test, or record why it is not needed.",
    });
  }

  for (const lab of facts.labs) {
    if (!lab.releasedAt || !lab.resultId || (lab.flag !== "CRITICAL_HIGH" && lab.flag !== "CRITICAL_LOW")) {
      continue;
    }
    const ageDays = (facts.now.getTime() - lab.releasedAt.getTime()) / 86_400_000;
    if (ageDays > 30) {
      continue;
    }
    const repeated = facts.labs.some(
      (later) => later.code === lab.code && later.status !== "CANCELLED" && later.orderedAt > lab.releasedAt!,
    );
    if (repeated) {
      continue;
    }
    hits.push({
      key: `follow-up-lab:critical:${lab.resultId}`,
      severity: "info",
      message: `${lab.name} was critical and has no later order.`,
      suggestedAction: "Repeat the critical test, or record why a repeat is not needed.",
    });
  }
  return hits;
}

export function interactionAlerts(facts: CdssFacts) {
  const ordered = facts.medicationOrder?.name;
  if (!ordered) {
    return [];
  }
  const hits: {
    key: string;
    severity: "warning" | "critical";
    message: string;
    suggestedAction: string;
  }[] = [];
  for (const row of facts.interactions) {
    const orderIsA = includesDrug(ordered, row.drugA);
    const orderIsB = includesDrug(ordered, row.drugB);
    if (orderIsA === orderIsB) {
      continue;
    }
    const otherToken = orderIsA ? row.drugB : row.drugA;
    const other = facts.activeDrugs.find((drug) => includesDrug(drug, otherToken));
    if (!other) {
      continue;
    }
    hits.push({
      key: `drug-drug:${row.drugA}:${row.drugB}`,
      severity: row.severity,
      message: `${ordered} interacts with ${other}. ${row.effect}`,
      suggestedAction: row.suggestedAction,
    });
  }
  return hits;
}
