import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { barcodeSvg } from "../../../barcode";
import { PrintButton } from "../../../forms";
import { formatWhen } from "../../../time";

export default function SpecimenLabelPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <SpecimenLabel params={params} />
    </Suspense>
  );
}

async function SpecimenLabel({ params }: { params: Promise<{ id: string }> }) {
  await requireModule("laboratory");
  const { id } = await params;
  const specimen = await prisma.specimen.findUnique({
    where: { id },
    include: {
      collectedBy: { select: { name: true } },
      order: {
        include: {
          patient: { select: { fullName: true, mrn: true } },
          labTest: { select: { name: true, code: true } },
        },
      },
    },
  });
  if (!specimen || !specimen.order.labTest) {
    notFound();
  }
  const svg = barcodeSvg(specimen.accessionNumber);

  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-6 py-10">
      <style>{`@media print { aside, header, nav { display: none !important; } body { background: white; } }`}</style>
      <Link href={`/laboratory/${specimen.orderId}`} className="text-sm text-blue-800 print:hidden">
        Back to the order
      </Link>
      <section className="rounded-lg border border-slate-300 bg-white p-4 text-slate-950">
        <p className="text-xs font-semibold tracking-wide uppercase">Teaching Hospital Laboratory</p>
        <p className="mt-2 text-lg font-semibold">{specimen.accessionNumber}</p>
        <p className="text-sm">
          {specimen.order.patient.fullName} · {specimen.order.patient.mrn}
        </p>
        <p className="text-sm">
          {specimen.order.labTest.name} ({specimen.order.labTest.code})
        </p>
        <p className="text-sm">
          Collected {formatWhen(specimen.collectedAt)} · {specimen.collectedBy.name}
        </p>
        <div className="mt-3" dangerouslySetInnerHTML={svg ? { __html: svg } : undefined} />
        <p className="mt-1 text-center text-xs tracking-widest">{specimen.accessionNumber}</p>
      </section>
      <PrintButton />
    </main>
  );
}
