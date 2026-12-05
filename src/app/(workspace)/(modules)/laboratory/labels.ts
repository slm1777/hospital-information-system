export const flagLabels = {
  NORMAL: "Normal",
  LOW: "Low",
  HIGH: "High",
  CRITICAL_LOW: "Critical low",
  CRITICAL_HIGH: "Critical high",
} as const;

export type ResultFlagName = keyof typeof flagLabels;

export function flagTone(flag: ResultFlagName) {
  if (flag === "CRITICAL_LOW" || flag === "CRITICAL_HIGH") {
    return "font-semibold text-red-700";
  }
  if (flag === "LOW" || flag === "HIGH") {
    return "font-medium text-amber-800";
  }
  return "text-slate-700";
}

export function isCritical(flag: ResultFlagName) {
  return flag === "CRITICAL_LOW" || flag === "CRITICAL_HIGH";
}
