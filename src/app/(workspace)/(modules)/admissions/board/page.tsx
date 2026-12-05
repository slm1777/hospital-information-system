import Link from "next/link";
import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { canReleaseBed } from "../access";
import { maintenanceBedAction, releaseBedAction } from "../actions";
import { bedStatusLabels, bedTone, bedTypeLabels, type BedStatusName, type BedTypeName } from "../labels";
import { AdmissionNav } from "../nav";

export default function BoardPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <BedBoard searchParams={searchParams} />
    </Suspense>
  );
}

async function BedBoard({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireModule("admissions");
  const error = (await searchParams).error;
  const wards = await prisma.ward.findMany({
    orderBy: { name: "asc" },
    include: {
      department: { select: { name: true } },
      beds: {
        orderBy: { number: "asc" },
        include: {
          admissions: {
            where: { status: "ADMITTED" },
            take: 1,
            include: { patient: { select: { fullName: true, mrn: true } } },
          },
        },
      },
    },
  });
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "Admission",
    entityId: "board",
  });
  const release = canReleaseBed(user.role);

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">Bed board</h1>
        <p className="text-sm text-slate-600">Each ward, colored by bed status.</p>
      </div>
      <AdmissionNav current="/admissions/board" />
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <ul className="flex flex-wrap gap-2 text-xs">
        {(Object.keys(bedStatusLabels) as BedStatusName[]).map((status) => (
          <li key={status} className={`rounded-md border px-2 py-1 ${bedTone[status]}`}>
            {bedStatusLabels[status]}
          </li>
        ))}
      </ul>
      {wards.length === 0 ? (
        <p className="text-sm text-slate-600">No wards are set up yet.</p>
      ) : (
        wards.map((ward) => {
          const occupied = ward.beds.filter((bed) => bed.status === "OCCUPIED").length;
          const occupancy = ward.beds.length === 0 ? 0 : Math.round((occupied / ward.beds.length) * 100);
          return (
            <section key={ward.id} className="flex flex-col gap-3">
              <div>
                <h2 className="font-semibold text-blue-950">{ward.name}</h2>
                <p className="text-sm text-slate-600">
                  {ward.department.name} · {occupancy}% occupied
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {ward.beds.map((bed) => {
                  const status = bed.status as BedStatusName;
                  const stay = bed.admissions[0];
                  return (
                    <article
                      key={bed.id}
                      className={`flex min-h-32 flex-col justify-between rounded-lg border p-3 text-sm ${bedTone[status]}`}
                      aria-label={`Bed ${bed.number}, ${bedStatusLabels[status]}`}
                    >
                      <div>
                        <p className="font-semibold">Bed {bed.number}</p>
                        <p>{bedTypeLabels[bed.type as BedTypeName]}</p>
                        <p>{bedStatusLabels[status]}</p>
                        {stay ? (
                          <Link href={`/admissions/${stay.id}`} className="mt-2 block font-medium underline">
                            {stay.patient.fullName}
                          </Link>
                        ) : null}
                      </div>
                      {release && (status === "CLEANING" || status === "MAINTENANCE") ? (
                        <form action={releaseBedAction} className="mt-3">
                          <input type="hidden" name="bedId" value={bed.id} />
                          <button type="submit" className="font-medium underline">
                            Mark available
                          </button>
                        </form>
                      ) : null}
                      {release && status === "AVAILABLE" ? (
                        <form action={maintenanceBedAction} className="mt-3">
                          <input type="hidden" name="bedId" value={bed.id} />
                          <button type="submit" className="underline">
                            Maintenance
                          </button>
                        </form>
                      ) : null}
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })
      )}
    </main>
  );
}
