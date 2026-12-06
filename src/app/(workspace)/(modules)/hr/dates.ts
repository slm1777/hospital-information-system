export function parseDay(value: string) {
  const match = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) {
    return null;
  }
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDay(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function startOfWeek(day: Date) {
  const date = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate()));
  const weekday = date.getUTCDay();
  const delta = weekday === 0 ? -6 : 1 - weekday;
  date.setUTCDate(date.getUTCDate() + delta);
  return date;
}

export function addDays(day: Date, count: number) {
  const date = new Date(day);
  date.setUTCDate(date.getUTCDate() + count);
  return date;
}

export function todayStamp() {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

export function inclusiveDays(start: Date, end: Date) {
  return Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
}

export function eachDay(start: Date, end: Date) {
  const days: Date[] = [];
  for (let cursor = start.getTime(); cursor <= end.getTime(); cursor += 86400000) {
    days.push(new Date(cursor));
  }
  return days;
}
