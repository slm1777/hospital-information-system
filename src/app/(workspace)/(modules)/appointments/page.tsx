import Link from "next/link";
import { Suspense } from "react";
import { requireModule } from "@/lib/session";
import { AppointmentNav } from "./nav";

export default function AppointmentsPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <AppointmentsHome />
    </Suspense>
  );
}

async function AppointmentsHome() {
  await requireModule("appointments");
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">Appointments</h1>
        <p className="text-sm text-slate-600">Clinic hours, booking, and today’s queue.</p>
      </div>
      <AppointmentNav current="/appointments" />
      <div className="grid gap-3 sm:grid-cols-2">
        <Card href="/appointments/book" title="Book" text="Choose a clinic, a doctor, an open slot, and a patient." />
        <Card href="/appointments/today" title="Today" text="Reception list for today, with check-in." />
        <Card href="/appointments/mine" title="My patients" text="The signed-in doctor’s queue for today." />
        <Card href="/appointments/calendar" title="Calendar" text="One doctor’s day, slot by slot." />
        <Card href="/appointments/schedules" title="Schedules" text="Working days, hours, and slot length for each clinic." />
      </div>
    </main>
  );
}

function Card({ href, title, text }: { href: string; title: string; text: string }) {
  return (
    <Link href={href} className="rounded-lg border border-blue-100 bg-white p-4">
      <h2 className="font-semibold text-blue-950">{title}</h2>
      <p className="mt-1 text-sm text-slate-600">{text}</p>
    </Link>
  );
}
