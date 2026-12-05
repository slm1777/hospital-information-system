import type { ResultFlagName } from "./labels";

type AgeGroupName = "NEONATE" | "CHILD" | "ADULT";
type SexName = "FEMALE" | "MALE" | "UNKNOWN";

export function ageGroupFor(dateOfBirth: Date, today = new Date()): AgeGroupName {
  let years = today.getFullYear() - dateOfBirth.getUTCFullYear();
  const monthDelta = today.getMonth() - dateOfBirth.getUTCMonth();
  const dayDelta = today.getDate() - dateOfBirth.getUTCDate();
  if (monthDelta < 0 || (monthDelta === 0 && dayDelta < 0)) {
    years -= 1;
  }
  if (years >= 18) {
    return "ADULT";
  }
  let months = (today.getFullYear() - dateOfBirth.getUTCFullYear()) * 12 + (today.getMonth() - dateOfBirth.getUTCMonth());
  if (today.getDate() < dateOfBirth.getUTCDate()) {
    months -= 1;
  }
  if (months < 1) {
    return "NEONATE";
  }
  return "CHILD";
}

export function referenceFor(
  ranges: { sex: SexName; ageGroup: AgeGroupName; low: number; high: number }[],
  sex: SexName,
  ageGroup: AgeGroupName,
) {
  if (sex === "FEMALE" || sex === "MALE") {
    return ranges.find((range) => range.sex === sex && range.ageGroup === ageGroup) ?? null;
  }
  const matches = ranges.filter((range) => range.ageGroup === ageGroup);
  if (matches.length === 0) {
    return null;
  }
  return {
    sex,
    ageGroup,
    low: Math.min(...matches.map((range) => range.low)),
    high: Math.max(...matches.map((range) => range.high)),
  };
}

export function flagValue(value: number, low: number, high: number): ResultFlagName {
  const width = Math.max(high - low, 0);
  if (value < low - width) {
    return "CRITICAL_LOW";
  }
  if (value < low) {
    return "LOW";
  }
  if (value > high + width) {
    return "CRITICAL_HIGH";
  }
  if (value > high) {
    return "HIGH";
  }
  return "NORMAL";
}
