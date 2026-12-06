import { allergyMatch } from "./drugs";
import { doseAlerts } from "./doses";
import { earlyWarning } from "./ews";
import { followUpAlerts, immunizationAlerts, interactionAlerts } from "./reminders";
import type { CdssFacts, CdssRule } from "./types";

function drugAllergy(facts: CdssFacts) {
  const order = facts.medicationOrder;
  if (!order) {
    return [];
  }
  const hits: { key: string; severity: "critical"; message: string; suggestedAction: string }[] = [];
  for (const allergy of facts.allergies) {
    if (allergy.type !== "DRUG") {
      continue;
    }
    const match = allergyMatch(allergy.allergen, order.name);
    if (!match) {
      continue;
    }
    const relation = match === "related" ? "a related drug class" : "the same drug class";
    hits.push({
      key: `drug-allergy:${allergy.allergen.toLowerCase()}`,
      severity: "critical",
      message: `${order.name} matches the recorded allergy to ${allergy.allergen} (${relation}).`,
      suggestedAction: "Choose a drug from another class, or record why this drug is still required.",
    });
  }
  return hits;
}

function criticalLabs(facts: CdssFacts) {
  return facts.labs.flatMap((lab) => {
    if (!lab.releasedAt || !lab.resultId || (lab.flag !== "CRITICAL_HIGH" && lab.flag !== "CRITICAL_LOW")) {
      return [];
    }
    const direction = lab.flag === "CRITICAL_HIGH" ? "critical high" : "critical low";
    return [
      {
        key: `critical-lab:${lab.resultId}`,
        severity: "critical" as const,
        message: `${lab.name} (${lab.code}) is ${direction} at ${lab.value} ${lab.unit}.`,
        suggestedAction: "Review the result with the patient before continuing routine orders.",
      },
    ];
  });
}

function warningScore(facts: CdssFacts) {
  const score = earlyWarning(facts);
  if (!score) {
    return [];
  }
  const band = score.band === "adult" ? "Adult" : "Pediatric";
  return [
    {
      key: "early-warning",
      severity: score.severity,
      message: `${band} early warning score is ${score.score}.`,
      suggestedAction:
        score.severity === "critical"
          ? "Repeat the vital signs, increase monitoring, and call for a senior review."
          : "Review the patient and increase monitoring.",
    },
  ];
}

const guidelineCards: { id: string; prefixes: string[]; title: string; steps: string[] }[] = [
  {
    id: "asthma",
    prefixes: ["J45"],
    title: "Asthma",
    steps: [
      "Confirm whether this visit is an exacerbation.",
      "Give a reliever and check oxygen saturation.",
      "Review a controller inhaler and a written action plan.",
      "Check inhaler technique, and a spacer for a child.",
    ],
  },
  {
    id: "pneumonia",
    prefixes: ["J18"],
    title: "Pneumonia",
    steps: [
      "Assess severity, oxygen saturation, and respiratory rate.",
      "Obtain a chest image and a white cell count when the patient is unwell.",
      "Choose an antibiotic for the severity and the likely organism.",
      "Review again if oxygen or the respiratory rate worsens.",
    ],
  },
  {
    id: "diabetes",
    prefixes: ["E10", "E11"],
    title: "Diabetes",
    steps: [
      "Check glucose, and HbA1c when none was released in the last six months.",
      "For type 2 diabetes, metformin is the usual first medicine when the kidneys allow it.",
      "Look at the feet, blood pressure, and kidneys.",
      "Agree a follow-up plan for glucose and education.",
    ],
  },
];

function codeMatches(code: string, prefix: string) {
  return code === prefix || code.startsWith(`${prefix}.`);
}

function guidelines(facts: CdssFacts) {
  const codes = facts.focusCodes ?? [];
  return guidelineCards.flatMap((card) => {
    const matched = codes.some((code) => card.prefixes.some((prefix) => codeMatches(code, prefix)));
    if (!matched) {
      return [];
    }
    return [
      {
        key: `guideline:${card.id}`,
        severity: "info" as const,
        message: card.steps.map((step, index) => `${index + 1}. ${step}`).join("\n"),
        suggestedAction: `${card.title}: use this short guideline while writing the plan.`,
      },
    ];
  });
}

export const cdssRules: CdssRule[] = [
  {
    id: "drug-allergy",
    name: "Drug allergy",
    trigger: "medication_order",
    severity: "critical",
    message: "The ordered drug matches a recorded drug allergy or the same drug class.",
    suggestedAction: "Choose a drug from another class, or record why this drug is still required.",
    condition: drugAllergy,
  },
  {
    id: "drug-drug",
    name: "Drug interaction",
    trigger: "medication_order",
    severity: "warning",
    message: "The ordered drug interacts with a medicine the patient is already taking.",
    suggestedAction: "Review the pair and change one drug, or record why both are required.",
    condition: interactionAlerts,
  },
  {
    id: "dose-range",
    name: "Dose range",
    trigger: "medication_order",
    severity: "warning",
    message: "The dose is above the single-dose limit. For a child the limit uses weight.",
    suggestedAction: "Lower the dose, or record a weight and why this dose is required.",
    condition: doseAlerts,
  },
  {
    id: "critical-lab",
    name: "Critical lab value",
    trigger: "lab_result",
    severity: "critical",
    message: "A released laboratory result is critically high or critically low.",
    suggestedAction: "Review the critical result before routine orders continue.",
    condition: criticalLabs,
  },
  {
    id: "early-warning",
    name: "Early warning score",
    trigger: "vitals",
    severity: "warning",
    message: "The early warning score from the latest vital signs is above the threshold.",
    suggestedAction: "Review the patient and increase monitoring. Call for a senior review when the score is high.",
    condition: warningScore,
  },
  {
    id: "immunization-reminder",
    name: "Overdue immunizations",
    trigger: "chart_open",
    severity: "info",
    message: "The patient is past the age for a due vaccine that is not on the chart.",
    suggestedAction: "Offer the overdue vaccine, or record it if it was given elsewhere.",
    condition: immunizationAlerts,
  },
  {
    id: "follow-up-lab",
    name: "Follow-up lab not done",
    trigger: "chart_open",
    severity: "info",
    message: "A diagnosis or a critical result expects a laboratory test that has not been ordered.",
    suggestedAction: "Order the follow-up test, or record why it is not needed.",
    condition: followUpAlerts,
  },
  {
    id: "guideline",
    name: "Diagnosis guideline",
    trigger: "diagnosis",
    severity: "info",
    message: "A short guideline is available for asthma, pneumonia, or diabetes.",
    suggestedAction: "Review the guideline card while writing the plan.",
    condition: guidelines,
  },
];

export function isKnownRule(ruleId: string) {
  return cdssRules.some((rule) => rule.id === ruleId);
}
