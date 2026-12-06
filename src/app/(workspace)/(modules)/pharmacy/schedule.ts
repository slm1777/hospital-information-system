export const medicationFrequencies = [
  "STAT",
  "Once daily",
  "Twice daily",
  "Three times daily",
  "Four times daily",
  "Every 6 hours",
  "Every 8 hours",
  "Every 12 hours",
  "At night",
] as const;

export type MedicationFrequency = (typeof medicationFrequencies)[number];

const hoursByFrequency: Record<Exclude<MedicationFrequency, "STAT">, number[]> = {
  "Once daily": [8],
  "Twice daily": [8, 20],
  "Three times daily": [8, 14, 22],
  "Four times daily": [6, 12, 18, 22],
  "Every 6 hours": [0, 6, 12, 18],
  "Every 8 hours": [6, 14, 22],
  "Every 12 hours": [8, 20],
  "At night": [22],
};

export function isMedicationFrequency(value: string): value is MedicationFrequency {
  return medicationFrequencies.includes(value as MedicationFrequency);
}

export function scheduleDoses(frequency: string, from: Date) {
  if (!isMedicationFrequency(frequency) || frequency === "STAT") {
    return [new Date(from)];
  }
  const hours = hoursByFrequency[frequency];
  const end = from.getTime() + 24 * 60 * 60 * 1000;
  const doses: Date[] = [];
  const start = new Date(from);
  start.setHours(0, 0, 0, 0);
  for (let day = 0; day < 3; day += 1) {
    for (const hour of hours) {
      const at = new Date(start);
      at.setDate(start.getDate() + day);
      at.setHours(hour, 0, 0, 0);
      if (at.getTime() >= from.getTime() && at.getTime() <= end) {
        doses.push(at);
      }
    }
  }
  return doses.length > 0 ? doses : [new Date(from)];
}

export function doseState(scheduledAt: Date, givenAt: Date | null, now: Date) {
  if (givenAt) {
    return "Given" as const;
  }
  if (scheduledAt.getTime() + 60 * 60 * 1000 < now.getTime()) {
    return "Missed" as const;
  }
  if (scheduledAt.getTime() <= now.getTime()) {
    return "Due" as const;
  }
  return "Scheduled" as const;
}
