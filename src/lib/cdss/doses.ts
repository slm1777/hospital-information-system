import { isChild } from "./age";
import { includesDrug } from "./drugs";
import type { CdssFacts } from "./types";

const doseLimits: {
  names: string[];
  adultMaxMg: number;
  childMgPerKg: number;
  childAbsoluteMaxMg: number;
}[] = [
  { names: ["paracetamol", "acetaminophen"], adultMaxMg: 1000, childMgPerKg: 15, childAbsoluteMaxMg: 1000 },
  { names: ["ibuprofen"], adultMaxMg: 800, childMgPerKg: 10, childAbsoluteMaxMg: 400 },
  { names: ["amoxicillin"], adultMaxMg: 1000, childMgPerKg: 30, childAbsoluteMaxMg: 1000 },
  { names: ["morphine"], adultMaxMg: 20, childMgPerKg: 0.3, childAbsoluteMaxMg: 10 },
];

export function parseDoseMg(dose: string): { mg: number; perKg: boolean } | null {
  const match = dose.trim().toLowerCase().match(/^(\d+(?:\.\d+)?)\s*(mg|g|mcg|micrograms?)?/);
  if (!match) {
    return null;
  }
  let mg = Number(match[1]);
  const unit = match[2] ?? "mg";
  if (unit === "g") {
    mg *= 1000;
  } else if (unit.startsWith("mcg") || unit.startsWith("microgram")) {
    mg /= 1000;
  }
  if (!Number.isFinite(mg) || mg <= 0) {
    return null;
  }
  return { mg, perKg: /\/\s*kg\b/.test(dose.toLowerCase()) };
}

function roundMg(value: number) {
  return Math.round(value * 10) / 10;
}

export function doseAlerts(facts: CdssFacts) {
  const order = facts.medicationOrder;
  if (!order) {
    return [];
  }
  const limit = doseLimits.find((item) => item.names.some((name) => includesDrug(order.name, name)));
  if (!limit) {
    return [];
  }
  const parsed = parseDoseMg(order.dose);
  if (!parsed) {
    return [];
  }
  const child = isChild(facts.dateOfBirth, facts.now);
  if (child && facts.weightKg === null && !parsed.perKg && parsed.mg <= limit.childAbsoluteMaxMg) {
    return [
      {
        key: `dose-range:${limit.names[0]}:weight`,
        severity: "warning" as const,
        message: `${order.name} needs a recorded weight before the mg/kg dose can be checked.`,
        suggestedAction: "Weigh the child, then order the dose in mg or mg/kg.",
      },
    ];
  }
  const ceiling = child
    ? Math.min(
        limit.childAbsoluteMaxMg,
        facts.weightKg === null ? limit.childAbsoluteMaxMg : limit.childMgPerKg * facts.weightKg,
      )
    : limit.adultMaxMg;
  const given = parsed.perKg && facts.weightKg !== null ? parsed.mg * facts.weightKg : parsed.mg;
  const perKgOver = parsed.perKg && parsed.mg > limit.childMgPerKg;
  if (given <= ceiling && !perKgOver) {
    return [];
  }
  const limitText = child
    ? `${roundMg(ceiling)} mg (${limit.childMgPerKg} mg/kg, and not above ${limit.childAbsoluteMaxMg} mg)`
    : `${limit.adultMaxMg} mg`;
  return [
    {
      key: `dose-range:${limit.names[0]}`,
      severity: "warning" as const,
      message: `${order.name} ${order.dose} is above the single-dose limit of ${limitText}.`,
      suggestedAction: "Lower the dose, or record why this dose is required.",
    },
  ];
}
