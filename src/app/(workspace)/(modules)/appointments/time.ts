export const weekdays = [
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
] as const;

export type WeekdayName = (typeof weekdays)[number];

export const weekdayLabels: Record<WeekdayName, string> = {
  SUNDAY: "Sunday",
  MONDAY: "Monday",
  TUESDAY: "Tuesday",
  WEDNESDAY: "Wednesday",
  THURSDAY: "Thursday",
  FRIDAY: "Friday",
  SATURDAY: "Saturday",
};

export const statusLabels = {
  BOOKED: "Booked",
  CHECKED_IN: "Checked-in",
  IN_CONSULTATION: "In consultation",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  NO_SHOW: "No-show",
} as const;

export type AppointmentStatusName = keyof typeof statusLabels;

export const blockingStatuses: AppointmentStatusName[] = [
  "BOOKED",
  "CHECKED_IN",
  "IN_CONSULTATION",
  "COMPLETED",
];

export function formatLocalDate(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function parseLocalDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return null;
  }
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (formatLocalDate(date) !== value) {
    return null;
  }
  return date;
}

export function weekdayOf(date: Date): WeekdayName {
  return weekdays[date.getDay()];
}

export function formatClock(date: Date) {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export function formatMinutes(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

export function minutesFromClock(value: string) {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) {
    return null;
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) {
    return null;
  }
  return hours * 60 + minutes;
}

export function startOfLocalDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function endOfLocalDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
}

export function slotKey(doctorId: string, startsAt: Date) {
  return `${doctorId}|${startsAt.toISOString()}`;
}

export function slotsForSchedule(
  schedule: { startMinutes: number; endMinutes: number; slotMinutes: number },
  day: Date,
) {
  const slots: { startsAt: Date; endsAt: Date }[] = [];
  for (
    let cursor = schedule.startMinutes;
    cursor + schedule.slotMinutes <= schedule.endMinutes;
    cursor += schedule.slotMinutes
  ) {
    const startsAt = new Date(
      day.getFullYear(),
      day.getMonth(),
      day.getDate(),
      Math.floor(cursor / 60),
      cursor % 60,
      0,
      0,
    );
    slots.push({
      startsAt,
      endsAt: new Date(startsAt.getTime() + schedule.slotMinutes * 60_000),
    });
  }
  return slots;
}
