export function ageLabel(dateOfBirth: Date) {
  const today = new Date();
  let years = today.getFullYear() - dateOfBirth.getUTCFullYear();
  const monthDelta = today.getMonth() - dateOfBirth.getUTCMonth();
  const dayDelta = today.getDate() - dateOfBirth.getUTCDate();
  if (monthDelta < 0 || (monthDelta === 0 && dayDelta < 0)) {
    years -= 1;
  }
  if (years >= 1) {
    return years === 1 ? "1 year" : `${years} years`;
  }

  let months =
    (today.getFullYear() - dateOfBirth.getUTCFullYear()) * 12 +
    (today.getMonth() - dateOfBirth.getUTCMonth());
  if (today.getDate() < dateOfBirth.getUTCDate()) {
    months -= 1;
  }
  if (months < 1) {
    return "Under 1 month";
  }
  return months === 1 ? "1 month" : `${months} months`;
}

export function calculateBodyMassIndex(weightKg: number, heightCm: number) {
  if (weightKg <= 0 || heightCm <= 0) {
    return null;
  }
  const heightM = heightCm / 100;
  return Math.round((weightKg / (heightM * heightM)) * 10) / 10;
}

export function todayUtcDate() {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

export function formatBmi(value: number | null) {
  if (value === null) {
    return "";
  }
  return value.toFixed(1);
}
