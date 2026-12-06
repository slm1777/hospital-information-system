export type ReportRange = {
  start: Date;
  end: Date;
  from: string;
  to: string;
};

function stamp(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function parseDay(value: string | undefined) {
  if (!value) {
    return null;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }
  return date;
}

export function reportRange(fromRaw: string | undefined, toRaw: string | undefined): ReportRange {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let start = parseDay(fromRaw) ?? monthStart;
  let endDay = parseDay(toRaw) ?? today;
  if (start > endDay) {
    const swap = start;
    start = endDay;
    endDay = swap;
  }
  const maxEnd = new Date(start);
  maxEnd.setDate(maxEnd.getDate() + 365);
  if (endDay > maxEnd) {
    endDay = maxEnd;
  }
  return {
    start,
    end: new Date(endDay.getFullYear(), endDay.getMonth(), endDay.getDate(), 23, 59, 59, 999),
    from: stamp(start),
    to: stamp(endDay),
  };
}

export function eachDay(range: ReportRange) {
  const days: Date[] = [];
  const cursor = new Date(range.start.getFullYear(), range.start.getMonth(), range.start.getDate());
  const last = new Date(range.end.getFullYear(), range.end.getMonth(), range.end.getDate());
  while (cursor <= last && days.length < 366) {
    days.push(new Date(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}

export function utcDay(date: Date) {
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
}

export function dayLabel(date: Date) {
  return `${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}
