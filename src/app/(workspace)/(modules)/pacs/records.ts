import { randomBytes } from "node:crypto";
import { logAction } from "@/lib/audit";
import type { AppRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { canStoreImages } from "./access";
import { readDicomHeader, type DicomHeader } from "./dicom";
import { removePacsFile, writePacsFile } from "./files";

type Actor = { id: string; role: AppRole };
type MediaName = "DICOM" | "JPEG" | "PNG";

const ready = new Set(["SCANNED", "REPORTED", "DELIVERED"]);

function createUid() {
  return `2.25.${BigInt(`0x${randomBytes(12).toString("hex")}`).toString(10)}`;
}

function mediaOf(name: string, bytes: Uint8Array): MediaName | null {
  const lower = name.toLowerCase();
  if (lower.endsWith(".dcm") || (bytes.length > 132 && bytes[128] === 68 && bytes[129] === 73 && bytes[130] === 67 && bytes[131] === 77)) {
    return "DICOM";
  }
  if (bytes.length > 2 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    return "JPEG";
  }
  if (bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return "PNG";
  }
  return null;
}

type Prepared = {
  media: MediaName;
  bytes: Uint8Array;
  header: DicomHeader | null;
  extension: string;
};

export async function uploadImages(actor: Actor, radiologyStudyId: string, files: File[]) {
  if (!canStoreImages(actor.role)) {
    return { error: "A radiologist stores the images." };
  }
  const chosen = files.filter((file) => file.size > 0);
  if (chosen.length === 0) {
    return { error: "Choose a DICOM, JPG, or PNG file." };
  }
  if (chosen.length > 20) {
    return { error: "Upload up to 20 images at a time." };
  }
  if (chosen.some((file) => file.size > 15 * 1024 * 1024)) {
    return { error: "Each image must be under 15 MB." };
  }
  const exam = await prisma.radiologyStudy.findUnique({
    where: { id: radiologyStudyId },
    include: {
      pacsStudy: true,
      order: { include: { patient: { select: { id: true, mrn: true } }, radiologyExam: true } },
    },
  });
  if (!exam?.order.radiologyExam) {
    return { error: "This exam is no longer available." };
  }
  if (!ready.has(exam.status)) {
    return { error: "Scan the patient before storing images." };
  }

  const prepared: Prepared[] = [];
  for (const file of chosen) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const media = mediaOf(file.name, bytes);
    if (!media) {
      return { error: "Upload DICOM, JPG, or PNG files only." };
    }
    if (media === "DICOM") {
      const header = readDicomHeader(bytes, exam.order.patient.mrn, exam.order.radiologyExam.modality);
      if ("error" in header) {
        return header;
      }
      prepared.push({ media, bytes, header, extension: "dcm" });
    } else {
      prepared.push({ media, bytes, header: null, extension: media === "JPEG" ? "jpg" : "png" });
    }
  }

  const dicomUids = new Set(prepared.flatMap((item) => (item.header ? [item.header.studyInstanceUid] : [])));
  if (dicomUids.size > 1) {
    return { error: "These DICOM files belong to more than one study." };
  }
  const dicomUid = [...dicomUids][0];
  if (exam.pacsStudy && dicomUid && exam.pacsStudy.studyInstanceUid !== dicomUid) {
    return { error: "These DICOM files belong to a different study." };
  }

  const firstDicom = prepared.find((item) => item.header)?.header ?? null;
  const photoSeriesUid = createUid();
  const written: string[] = [];
  try {
    const saved = await prisma.$transaction(async (tx) => {
      const pacsStudy = exam.pacsStudy
        ? exam.pacsStudy
        : await tx.pacsStudy.create({
            data: {
              studyInstanceUid: dicomUid ?? createUid(),
              patientId: exam.order.patient.id,
              radiologyStudyId: exam.id,
              modality: firstDicom?.modality ?? exam.order.radiologyExam!.modality,
              bodyPart: firstDicom?.bodyPart || exam.order.radiologyExam!.bodyPart,
              studyDate: firstDicom?.studyDate ?? exam.scannedAt ?? new Date(),
              uploadedById: actor.id,
            },
          });
      const existingSeries = await tx.pacsSeries.findMany({
        where: { pacsStudyId: pacsStudy.id },
        select: { seriesInstanceUid: true, seriesNumber: true },
      });
      const seriesIds = new Map(existingSeries.map((series) => [series.seriesInstanceUid, series.seriesNumber]));
      let nextSeriesNumber = existingSeries.reduce((max, series) => Math.max(max, series.seriesNumber), 0) + 1;
      const groups = new Map<string, { number: number; items: Prepared[] }>();
      for (const item of prepared) {
        const seriesUid = item.header?.seriesInstanceUid ?? photoSeriesUid;
        const current = groups.get(seriesUid);
        if (current) {
          current.items.push(item);
        } else {
          const number = seriesIds.get(seriesUid) ?? nextSeriesNumber;
          if (!seriesIds.has(seriesUid)) {
            nextSeriesNumber += 1;
          }
          groups.set(seriesUid, { number, items: [item] });
        }
      }
      let photoInstance = 1;
      for (const [seriesUid, group] of groups) {
        const series = await tx.pacsSeries.upsert({
          where: { pacsStudyId_seriesInstanceUid: { pacsStudyId: pacsStudy.id, seriesInstanceUid: seriesUid } },
          update: {},
          create: {
            pacsStudyId: pacsStudy.id,
            seriesInstanceUid: seriesUid,
            seriesNumber: group.number,
          },
        });
        for (const item of group.items) {
          const image = await tx.pacsImage.create({
            data: {
              seriesId: series.id,
              sopInstanceUid: item.header?.sopInstanceUid ?? createUid(),
              instanceNumber: item.header?.instanceNumber ?? photoInstance,
              storagePath: "pending",
              media: item.media,
              windowCenter: item.header?.windowCenter,
              windowWidth: item.header?.windowWidth,
            },
          });
          if (!item.header) {
            photoInstance += 1;
          }
          const storagePath = `${pacsStudy.id}/${image.id}.${item.extension}`;
          await tx.pacsImage.update({ where: { id: image.id }, data: { storagePath } });
          written.push(storagePath);
          await writePacsFile(storagePath, item.bytes);
        }
        const imageCount = await tx.pacsImage.count({ where: { seriesId: series.id } });
        await tx.pacsSeries.update({ where: { id: series.id }, data: { imageCount } });
      }
      const seriesCount = await tx.pacsSeries.count({ where: { pacsStudyId: pacsStudy.id } });
      const imageCount = await tx.pacsImage.count({ where: { series: { pacsStudyId: pacsStudy.id } } });
      return tx.pacsStudy.update({
        where: { id: pacsStudy.id },
        data: { seriesCount, imageCount },
      });
    });
    await logAction({
      userId: actor.id,
      action: exam.pacsStudy ? "UPDATE" : "CREATE",
      entity: "PacsStudy",
      entityId: saved.id,
      details: {
        radiologyStudyId: exam.id,
        patientId: exam.order.patient.id,
        studyInstanceUid: saved.studyInstanceUid,
        seriesCount: saved.seriesCount,
        imageCount: saved.imageCount,
      },
    });
    return { ok: true as const, pacsStudyId: saved.id };
  } catch (error) {
    await Promise.all(written.map((relativePath) => removePacsFile(relativePath)));
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return { error: "This image is already stored." };
    }
    throw error;
  }
}
