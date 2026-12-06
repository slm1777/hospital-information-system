export const contractTypes = ["PERMANENT", "FIXED_TERM", "LOCUM"] as const;
export const shiftSlots = ["MORNING", "EVENING", "NIGHT"] as const;
export const attendanceStatuses = ["PRESENT", "ABSENT", "LATE"] as const;
export const leaveTypes = ["ANNUAL", "SICK", "EMERGENCY"] as const;
export const leaveStatuses = ["PENDING", "APPROVED", "REJECTED"] as const;
export const applicantStages = ["APPLIED", "INTERVIEW", "HIRED", "REJECTED"] as const;

export const contractLabels: Record<(typeof contractTypes)[number], string> = {
  PERMANENT: "Permanent",
  FIXED_TERM: "Fixed term",
  LOCUM: "Locum",
};

export const slotLabels: Record<(typeof shiftSlots)[number], string> = {
  MORNING: "Morning",
  EVENING: "Evening",
  NIGHT: "Night",
};

export const attendanceLabels: Record<(typeof attendanceStatuses)[number], string> = {
  PRESENT: "Present",
  ABSENT: "Absent",
  LATE: "Late",
};

export const leaveTypeLabels: Record<(typeof leaveTypes)[number], string> = {
  ANNUAL: "Annual",
  SICK: "Sick",
  EMERGENCY: "Emergency",
};

export const leaveStatusLabels: Record<(typeof leaveStatuses)[number], string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};

export const stageLabels: Record<(typeof applicantStages)[number], string> = {
  APPLIED: "Applied",
  INTERVIEW: "Interview",
  HIRED: "Hired",
  REJECTED: "Rejected",
};

export function isContract(value: string): value is (typeof contractTypes)[number] {
  return contractTypes.includes(value as (typeof contractTypes)[number]);
}

export function isSlot(value: string): value is (typeof shiftSlots)[number] {
  return shiftSlots.includes(value as (typeof shiftSlots)[number]);
}

export function isAttendance(value: string): value is (typeof attendanceStatuses)[number] {
  return attendanceStatuses.includes(value as (typeof attendanceStatuses)[number]);
}

export function isLeaveType(value: string): value is (typeof leaveTypes)[number] {
  return leaveTypes.includes(value as (typeof leaveTypes)[number]);
}

export function isStage(value: string): value is (typeof applicantStages)[number] {
  return applicantStages.includes(value as (typeof applicantStages)[number]);
}
