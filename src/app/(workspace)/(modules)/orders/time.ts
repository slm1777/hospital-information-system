import type { AgeGroupName } from "./labels";

export function formatLocalDate(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function formatClock(date: Date) {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export function formatWhen(date: Date) {
  return `${formatLocalDate(date)} ${formatClock(date)}`;
}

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
