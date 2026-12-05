"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { saveReportAction, scheduleExamAction } from "./actions";

const fieldClassName =
  "h-9 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none focus-visible:border-blue-500 focus-visible:ring-3 focus-visible:ring-blue-200";

export function ScheduleForm({
  orderId,
  rooms,
}: {
  orderId: string;
  rooms: { id: string; label: string }[];
}) {
  const [state, action, pending] = useActionState(scheduleExamAction, {});
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="orderId" value={orderId} />
      <label className="flex flex-col gap-1.5 text-sm">
        Room
        <select className={fieldClassName} name="roomId" required defaultValue={rooms[0]?.id ?? ""}>
          {rooms.map((room) => (
            <option key={room.id} value={room.id}>
              {room.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Time
        <input className={fieldClassName} name="start" type="datetime-local" required />
      </label>
      {state.error ? <p className="text-sm text-destructive sm:col-span-2">{state.error}</p> : null}
      <div>
        <Button type="submit" disabled={pending || rooms.length === 0}>
          {pending ? "Booking…" : "Book the exam"}
        </Button>
      </div>
    </form>
  );
}

export function ReportForm({
  orderId,
  technique,
  findings,
  impression,
}: {
  orderId: string;
  technique: string;
  findings: string;
  impression: string;
}) {
  const [state, action, pending] = useActionState(saveReportAction, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="orderId" value={orderId} />
      <ReportField label="Technique" name="technique" defaultValue={technique} />
      <ReportField label="Findings" name="findings" defaultValue={findings} />
      <ReportField label="Impression" name="impression" defaultValue={impression} />
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save draft"}
        </Button>
      </div>
    </form>
  );
}

function ReportField({ label, name, defaultValue }: { label: string; name: string; defaultValue: string }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      {label}
      <textarea
        className="w-full rounded-lg border border-blue-100 bg-white px-3 py-2 text-sm outline-none focus-visible:border-blue-500 focus-visible:ring-3 focus-visible:ring-blue-200"
        name={name}
        rows={3}
        maxLength={2000}
        required
        defaultValue={defaultValue}
      />
    </label>
  );
}
