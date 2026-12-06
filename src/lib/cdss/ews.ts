import { ageParts } from "./age";
import type { CdssFacts, CdssSeverity } from "./types";

export const adultWarningScore = 5;
export const adultCriticalScore = 7;
export const pediatricWarningScore = 3;
export const pediatricCriticalScore = 5;

function systolic(bloodPressure: string) {
  const match = bloodPressure.match(/^(\d{2,3})\//);
  return match ? Number(match[1]) : null;
}

function pediatricLimits(years: number) {
  if (years < 1) {
    return { heartRateHigh: 160, heartRateLow: 90, respiratoryHigh: 50, respiratoryLow: 20, systolicLow: 70 };
  }
  if (years < 5) {
    return { heartRateHigh: 140, heartRateLow: 80, respiratoryHigh: 40, respiratoryLow: 20, systolicLow: 80 };
  }
  if (years < 12) {
    return { heartRateHigh: 120, heartRateLow: 70, respiratoryHigh: 30, respiratoryLow: 15, systolicLow: 90 };
  }
  return { heartRateHigh: 110, heartRateLow: 60, respiratoryHigh: 25, respiratoryLow: 12, systolicLow: 100 };
}

export function earlyWarning(facts: CdssFacts): { score: number; severity: CdssSeverity; band: "adult" | "pediatric" } | null {
  const vitals = facts.vitals;
  if (!vitals) {
    return null;
  }
  const { years } = ageParts(facts.dateOfBirth, facts.now);
  const pressure = systolic(vitals.bloodPressure);
  let score = 0;
  let counted = 0;

  if (years >= 18) {
    if (vitals.respiratoryRate !== null) {
      counted += 1;
      const rate = vitals.respiratoryRate;
      score += rate <= 8 ? 3 : rate <= 11 ? 1 : rate <= 20 ? 0 : rate <= 24 ? 2 : 3;
    }
    if (vitals.oxygenSaturation !== null) {
      counted += 1;
      const saturation = vitals.oxygenSaturation;
      score += saturation <= 91 ? 3 : saturation <= 93 ? 2 : saturation <= 95 ? 1 : 0;
    }
    if (vitals.temperature !== null) {
      counted += 1;
      const temperature = vitals.temperature;
      score += temperature <= 35 ? 3 : temperature <= 36 ? 1 : temperature <= 38 ? 0 : temperature <= 39 ? 1 : 2;
    }
    if (vitals.heartRate !== null) {
      counted += 1;
      const rate = vitals.heartRate;
      score += rate <= 40 ? 3 : rate <= 50 ? 1 : rate <= 90 ? 0 : rate <= 110 ? 1 : rate <= 130 ? 2 : 3;
    }
    if (pressure !== null) {
      counted += 1;
      score += pressure <= 90 ? 3 : pressure <= 100 ? 2 : pressure <= 110 ? 1 : pressure <= 219 ? 0 : 3;
    }
    if (counted < 2 || score < adultWarningScore) {
      return null;
    }
    return {
      score,
      band: "adult",
      severity: score >= adultCriticalScore ? "critical" : "warning",
    };
  }

  const limits = pediatricLimits(years);
  if (vitals.heartRate !== null) {
    counted += 1;
    if (vitals.heartRate > limits.heartRateHigh || vitals.heartRate < limits.heartRateLow) {
      score += 2;
    }
  }
  if (vitals.respiratoryRate !== null) {
    counted += 1;
    if (vitals.respiratoryRate > limits.respiratoryHigh || vitals.respiratoryRate < limits.respiratoryLow) {
      score += 2;
    }
  }
  if (vitals.oxygenSaturation !== null) {
    counted += 1;
    if (vitals.oxygenSaturation < 94) {
      score += 3;
    } else if (vitals.oxygenSaturation < 96) {
      score += 1;
    }
  }
  if (vitals.temperature !== null) {
    counted += 1;
    if (vitals.temperature >= 38.5 || vitals.temperature <= 35.5) {
      score += 2;
    }
  }
  if (pressure !== null) {
    counted += 1;
    if (pressure < limits.systolicLow) {
      score += 2;
    }
  }
  if (counted < 2 || score < pediatricWarningScore) {
    return null;
  }
  return {
    score,
    band: "pediatric",
    severity: score >= pediatricCriticalScore ? "critical" : "warning",
  };
}
