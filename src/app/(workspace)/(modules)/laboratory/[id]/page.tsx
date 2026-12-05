import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { canCollectSpecimen, canEnterResult, canVerifyResult } from "../access";
import { collectSpecimenAction, verifyResultAction } from "../actions";
import { ResultForm } from "../forms";
import { flagLabels, flagTone, type ResultFlagName } from "../labels";
import { ageGroupFor, referenceFor } from "../range";
import { formatTurnaround, formatWhen } from "../time";

export default function LabOrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <LabOrder params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function LabOrder({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await requireModule("laboratory");
  const { id } = await params;
  const error = (await searchParams).error;
  const order = await prisma.order.findFirst({
    where: { id, type: "LAB" },
    include: {
      patient: true,
      labTest: { include: { ranges: true } },
      specimen: { include: { collectedBy: { select: { name: true } } } },
      labResult: { include: { enteredBy: { select: { name: true } }, verifiedBy: { select: { name: true } } } },
      orderedBy: { select: { name: true } },
    },
  });
  if (!order || !order.labTest) {
    notFound();
  }
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "Order",
    entityId: order.id,
    details: { patientId: order.patientId, scope: "laboratory" },
  });
  const range = referenceFor(order.labTest.ranges, order.patient.sex, ageGroupFor(order.patient.dateOfBirth));
  const flag = order.labResult?.flag as ResultFlagName | undefined;

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <Link href="/laboratory" className="text-sm text-blue-800">
        Back to worklist
      </Link>
      <div>
        <p className="text-sm font-medium text-blue-800">{order.patient.mrn}</p>
        <h1 className="text-2xl font-semibold text-blue-950">{order.labTest.name}</h1>
        <p className="text-sm text-slate-600">
          {order.patient.fullName} · {order.priority} · {order.status} · ordered {formatWhen(order.orderedAt)} by {order.orderedBy.name}
        </p>
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <section className="rounded-lg border border-blue-100 bg-white p-4 text-sm">
        <h2 className="mb-2 font-semibold text-blue-950">Specimen</h2>
        {order.specimen ? (
          <div className="flex flex-col gap-2">
            <p>Accession {order.specimen.accessionNumber}</p>
            <p>
              Collected {formatWhen(order.specimen.collectedAt)} by {order.specimen.collectedBy.name}
            </p>
            <Link href={`/laboratory/specimens/${order.specimen.id}/label`} className="font-medium text-blue-800">
              Barcode label
            </Link>
          </div>
        ) : canCollectSpecimen(user.role) && order.status === "ORDERED" ? (
          <form action={collectSpecimenAction}>
            <input type="hidden" name="orderId" value={order.id} />
            <button type="submit" className="rounded-lg bg-blue-700 px-3 py-2 text-sm font-medium text-white">
              Collect specimen
            </button>
          </form>
        ) : (
          <p className="text-slate-600">No specimen has been collected.</p>
        )}
      </section>

      <section className="rounded-lg border border-blue-100 bg-white p-4 text-sm">
        <h2 className="mb-2 font-semibold text-blue-950">Result</h2>
        {range ? (
          <p className="mb-3 text-slate-600">
            Reference range {range.low}–{range.high} {order.labTest.unit}
          </p>
        ) : (
          <p className="mb-3 text-slate-600">No reference range for this age group.</p>
        )}
        {order.labResult ? (
          <div className="mb-4">
            <p>
              {order.labResult.value} {order.labResult.unit}{" "}
              <span className={flag ? flagTone(flag) : ""}>{flag ? flagLabels[flag] : ""}</span>
            </p>
            <p className="text-slate-600">
              Range used {order.labResult.referenceLow}–{order.labResult.referenceHigh} · entered by {order.labResult.enteredBy.name}
            </p>
            {order.labResult.comment ? <p className="mt-2 whitespace-pre-wrap">{order.labResult.comment}</p> : null}
            {order.labResult.releasedAt ? (
              <p className="mt-2">
                Released {formatWhen(order.labResult.releasedAt)}
                {order.labResult.verifiedBy ? ` by ${order.labResult.verifiedBy.name}` : ""}. Turnaround{" "}
                {formatTurnaround(order.labResult.turnaroundMinutes ?? 0)}.
              </p>
            ) : (
              <p className="mt-2 text-slate-600">Waiting for a pathologist to verify.</p>
            )}
          </div>
        ) : null}
        {canEnterResult(user.role) && order.specimen && !order.labResult?.releasedAt && order.status === "IN_PROGRESS" ? (
          <ResultForm
            orderId={order.id}
            unit={order.labResult?.unit || order.labTest.unit}
            value={order.labResult ? String(order.labResult.value) : ""}
            comment={order.labResult?.comment ?? ""}
          />
        ) : null}
        {canVerifyResult(user.role) && order.labResult && !order.labResult.releasedAt ? (
          order.labResult.enteredById === user.id ? (
            <p>A different user verifies this result.</p>
          ) : (
            <form action={verifyResultAction} className="mt-3">
              <input type="hidden" name="orderId" value={order.id} />
              <button type="submit" className="rounded-lg bg-blue-700 px-3 py-2 text-sm font-medium text-white">
                Verify and release
              </button>
            </form>
          )
        ) : null}
      </section>
    </main>
  );
}
