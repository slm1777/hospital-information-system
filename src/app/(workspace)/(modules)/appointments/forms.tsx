"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { bookAppointmentAction, saveScheduleAction } from "./actions";
import { weekdayLabels, weekdays } from "./time";

const fieldClassName =
  "h-9 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none focus-visible:border-blue-500 focus-visible:ring-3 focus-visible:ring-blue-200";

export function ScheduleForm({
  doctors,
  departments,
  lockedDoctorId,
}: {
  doctors: { id: string; name: string }[];
  departments: { id: string; name: string }[];
  lockedDoctorId?: string;
}) {
  const [state, action, pending] = useActionState(saveScheduleAction, {});
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      {lockedDoctorId ? (
        <input type="hidden" name="doctorId" value={lockedDoctorId} />
      ) : (
        <label className="flex flex-col gap-1.5 text-sm">
          Doctor
          <select className={fieldClassName} name="doctorId" required defaultValue="">
            <option value="">Choose a doctor</option>
            {doctors.map((doctor) => (
              <option key={doctor.id} value={doctor.id}>
                {doctor.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="flex flex-col gap-1.5 text-sm">
        Clinic
        <select className={fieldClassName} name="departmentId" required defaultValue="">
          <option value="">Choose a department</option>
          {departments.map((department) => (
            <option key={department.id} value={department.id}>
              {department.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Weekday
        <select className={fieldClassName} name="weekday" required defaultValue="MONDAY">
          {weekdays.map((weekday) => (
            <option key={weekday} value={weekday}>
              {weekdayLabels[weekday]}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Slot length (minutes)
        <select className={fieldClassName} name="slotMinutes" defaultValue="20">
          {[10, 15, 20, 30, 60].map((length) => (
            <option key={length} value={length}>
              {length}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Start
        <input className={fieldClassName} type="time" name="start" required defaultValue="09:00" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        End
        <input className={fieldClassName} type="time" name="end" required defaultValue="13:00" />
      </label>
      {state.error ? <p className="text-sm text-destructive sm:col-span-2">{state.error}</p> : null}
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save clinic hours"}
        </Button>
      </div>
    </form>
  );
}

export function BookForm({
  departmentId,
  doctorId,
  patientId,
  startsAt,
}: {
  departmentId: string;
  doctorId: string;
  patientId: string;
  startsAt: string;
}) {
  const [state, action, pending] = useActionState(bookAppointmentAction, {});
  return (
    <form action={action} className="flex flex-col items-start gap-3">
      <input type="hidden" name="departmentId" value={departmentId} />
      <input type="hidden" name="doctorId" value={doctorId} />
      <input type="hidden" name="patientId" value={patientId} />
      <input type="hidden" name="startsAt" value={startsAt} />
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Booking…" : "Book appointment"}
      </Button>
    </form>
  );
}
