export function ageParts(dateOfBirth: Date, today: Date) {
  let years = today.getFullYear() - dateOfBirth.getUTCFullYear();
  const monthDelta = today.getMonth() - dateOfBirth.getUTCMonth();
  const dayDelta = today.getDate() - dateOfBirth.getUTCDate();
  if (monthDelta < 0 || (monthDelta === 0 && dayDelta < 0)) {
    years -= 1;
  }
  let months =
    (today.getFullYear() - dateOfBirth.getUTCFullYear()) * 12 +
    (today.getMonth() - dateOfBirth.getUTCMonth());
  if (today.getDate() < dateOfBirth.getUTCDate()) {
    months -= 1;
  }
  return { years: Math.max(0, years), months: Math.max(0, months) };
}

export function isChild(dateOfBirth: Date, today: Date) {
  return ageParts(dateOfBirth, today).years < 18;
}
