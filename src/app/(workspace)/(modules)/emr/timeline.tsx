import { prisma } from "@/lib/prisma";
import { loadChart } from "./fhir/chart";
import { timelineEvents } from "./fhir/timeline";

export async function RecordTimeline({ patientId }: { patientId: string }) {
  const [chart, external] = await Promise.all([
    loadChart(patientId),
    prisma.externalRecord.findMany({
      where: { patientId },
      orderBy: { importedAt: "desc" },
      select: { id: true, facilityName: true, resourceType: true, occurredAt: true, summary: true },
    }),
  ]);
  if (!chart) {
    return null;
  }
  const events = timelineEvents(chart, external);
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-blue-100 bg-white p-4">
      <h3 className="text-lg font-semibold text-blue-950">Timeline</h3>
      {events.length === 0 ? (
        <p className="text-sm text-slate-600">No records yet.</p>
      ) : (
        <ol className="flex flex-col gap-3">
          {events.map((event) => (
            <li key={event.id} className="flex flex-wrap items-baseline gap-2 text-sm">
              <time className="w-24 shrink-0 text-slate-500">{event.at ?? "No date"}</time>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                  event.local ? "bg-blue-50 text-blue-900" : "bg-amber-100 text-amber-950"
                }`}
              >
                {event.source}
              </span>
              <span className="font-medium text-blue-950">{event.kind}</span>
              <span>{event.summary}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
