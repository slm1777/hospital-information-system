import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { canStoreImages } from "../../access";
import { UploadForm } from "../../forms";
import { formatStudyDate } from "../../time";
import { ImageViewer } from "../../viewer";

export default function PacsExamPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Exam params={params} />
    </Suspense>
  );
}

async function Exam({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireModule("pacs");
  const { id } = await params;
  const exam = await prisma.radiologyStudy.findUnique({
    where: { id },
    include: {
      order: {
        include: {
          patient: { select: { id: true, fullName: true, mrn: true } },
          radiologyExam: { select: { name: true, modality: true, bodyPart: true } },
        },
      },
      pacsStudy: {
        include: {
          series: {
            orderBy: { seriesNumber: "asc" },
            include: { images: { orderBy: { instanceNumber: "asc" } } },
          },
        },
      },
    },
  });
  if (!exam?.order.radiologyExam || exam.order.type !== "RADIOLOGY") {
    notFound();
  }
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "PacsStudy",
    entityId: exam.pacsStudy?.id ?? exam.id,
    details: { patientId: exam.order.patient.id, radiologyStudyId: exam.id },
  });
  const images =
    exam.pacsStudy?.series.flatMap((series) =>
      series.images.map((image) => ({
        id: image.id,
        media: image.media,
        seriesNumber: series.seriesNumber,
        instanceNumber: image.instanceNumber,
        windowCenter: image.windowCenter,
        windowWidth: image.windowWidth,
      })),
    ) ?? [];
  const stored = exam.pacsStudy;

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <Link href="/pacs" className="text-sm text-blue-800">
        Back to the archive
      </Link>
      <div>
        <p className="text-sm font-medium text-blue-800">{exam.order.patient.mrn}</p>
        <h1 className="text-2xl font-semibold text-blue-950">
          {exam.order.radiologyExam.modality} {exam.order.radiologyExam.name}
        </h1>
        <p className="text-sm text-slate-600">{exam.order.patient.fullName}</p>
      </div>
      {stored ? (
        <dl className="grid gap-3 rounded-lg border border-blue-100 bg-white p-4 text-sm sm:grid-cols-2">
          <Item label="Study instance UID" value={stored.studyInstanceUid} />
          <Item label="Modality" value={stored.modality} />
          <Item label="Body part" value={stored.bodyPart} />
          <Item label="Study date" value={formatStudyDate(stored.studyDate)} />
          <Item label="Series" value={String(stored.seriesCount)} />
          <Item label="Images" value={String(stored.imageCount)} />
        </dl>
      ) : (
        <p className="text-sm text-slate-600">No images stored for this exam.</p>
      )}
      {images.length > 0 ? <ImageViewer images={images} /> : null}
      {canStoreImages(user.role) && exam.pacsKey ? (
        <section className="rounded-lg border border-blue-100 bg-white p-4">
          <h2 className="mb-3 font-semibold text-blue-950">Upload</h2>
          <p className="mb-3 text-sm text-slate-600">DICOM files must use the MRN on this exam. JPG and PNG files are stored with the exam.</p>
          <UploadForm radiologyStudyId={exam.id} />
        </section>
      ) : null}
    </main>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-slate-500">{label}</dt>
      <dd className="break-all">{value}</dd>
    </div>
  );
}
