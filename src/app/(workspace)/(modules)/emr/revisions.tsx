import { prisma } from "@/lib/prisma";

function preview(before: unknown) {
  if (!before || typeof before !== "object" || Array.isArray(before)) {
    return [];
  }
  return Object.entries(before).flatMap(([key, value]) => {
    if (typeof value === "string" || typeof value === "number") {
      return [{ key, value: String(value) }];
    }
    if (value === null) {
      return [{ key, value: "—" }];
    }
    return [];
  });
}

export async function RevisionList({
  patientId,
  encounterId,
}: {
  patientId: string;
  encounterId: string;
}) {
  const revisions = await prisma.emrRevision.findMany({
    where: { patientId, encounterId },
    orderBy: { at: "desc" },
    take: 15,
    include: { editor: { select: { name: true } } },
  });
  if (revisions.length === 0) {
    return null;
  }

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-blue-100 bg-white p-4">
      <h2 className="text-lg font-semibold text-blue-950">Edit history</h2>
      <ul className="flex flex-col gap-3">
        {revisions.map((revision) => (
          <li key={revision.id} className="text-sm">
            <p>
              <span className="font-medium text-blue-950">{revision.editor.name}</span>
              {" · "}
              {revision.change} {revision.entity}
              {" · "}
              {revision.at.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
            </p>
            <dl className="mt-1 text-slate-700">
              {preview(revision.before).map((field) => (
                <div key={field.key}>
                  <dt className="inline text-xs tracking-wide text-slate-500 uppercase">{field.key}: </dt>
                  <dd className="inline whitespace-pre-wrap">{field.value}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </section>
  );
}
