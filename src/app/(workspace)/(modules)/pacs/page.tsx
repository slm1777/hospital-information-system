import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { formatStudyDate } from "./time";

export default function PacsPage({ searchParams }: { searchParams: Promise<{ study?: string }> }) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Archive searchParams={searchParams} />
    </Suspense>
  );
}

async function Archive({ searchParams }: { searchParams: Promise<{ study?: string }> }) {
  const user = await requireModule("pacs");
  const key = (await searchParams).study;
  if (key) {
    const match = await prisma.radiologyStudy.findUnique({ where: { pacsKey: key }, select: { id: true } });
    if (match) {
      redirect(`/pacs/exams/${match.id}`);
    }
  }
  const studies = await prisma.pacsStudy.findMany({
    orderBy: { studyDate: "desc" },
    take: 100,
    include: {
      radiologyStudy: {
        include: {
          order: {
            include: {
              patient: { select: { fullName: true, mrn: true } },
              radiologyExam: { select: { name: true } },
            },
          },
        },
      },
    },
  });
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "PacsStudy",
    entityId: "list",
  });

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">Image archive</h1>
        <p className="text-sm text-slate-600">Studies stored for radiology exams. Files stay on this server.</p>
      </div>
      {studies.length === 0 ? (
        <p className="text-sm text-slate-600">No images have been stored.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-blue-100 bg-white">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-blue-50 text-blue-950">
              <tr>
                {["Patient", "Exam", "Modality", "Body part", "Study date", "Series", "Images"].map((header) => (
                  <th key={header} className="px-3 py-2 font-medium">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {studies.map((study) => (
                <tr key={study.id} className="border-t border-blue-50">
                  <td className="px-3 py-2">
                    <Link href={`/pacs/exams/${study.radiologyStudyId}`} className="font-medium text-blue-800">
                      {study.radiologyStudy.order.patient.fullName}
                    </Link>
                    <span className="text-slate-600"> · {study.radiologyStudy.order.patient.mrn}</span>
                  </td>
                  <td className="px-3 py-2">{study.radiologyStudy.order.radiologyExam?.name}</td>
                  <td className="px-3 py-2">{study.modality}</td>
                  <td className="px-3 py-2">{study.bodyPart}</td>
                  <td className="px-3 py-2">{formatStudyDate(study.studyDate)}</td>
                  <td className="px-3 py-2">{study.seriesCount}</td>
                  <td className="px-3 py-2">{study.imageCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
