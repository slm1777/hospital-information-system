import dicomParser from "dicom-parser";

const UNCOMPRESSED = new Set(["1.2.840.10008.1.2", "1.2.840.10008.1.2.1"]);

const modalityMap: Record<string, string> = {
  CT: "CT",
  MR: "MRI",
  MRI: "MRI",
  US: "US",
  DX: "XRAY",
  CR: "XRAY",
  XA: "XRAY",
  RF: "XRAY",
  MG: "XRAY",
  RG: "XRAY",
};

export type DicomHeader = {
  studyInstanceUid: string;
  seriesInstanceUid: string;
  sopInstanceUid: string;
  instanceNumber: number;
  modality: string;
  bodyPart: string;
  studyDate: Date | null;
  windowCenter: number | null;
  windowWidth: number | null;
};

export type DicomPixels = {
  pixels: Uint8Array | Uint16Array | Int16Array;
  rows: number;
  columns: number;
  min: number;
  max: number;
  windowCenter: number;
  windowWidth: number;
  slope: number;
  intercept: number;
  invert: boolean;
};

export function readDicomHeader(bytes: Uint8Array, mrn: string, examModality: string): DicomHeader | { error: string } {
  let dataSet: dicomParser.DataSet;
  try {
    dataSet = dicomParser.parseDicom(bytes);
  } catch {
    return { error: "This file is not a DICOM image." };
  }
  const transferSyntax = dataSet.string("x00020010");
  if (transferSyntax && !UNCOMPRESSED.has(transferSyntax)) {
    return { error: "This DICOM image is compressed. Upload an uncompressed DICOM file or a JPG/PNG." };
  }
  const pixelData = dataSet.elements.x7fe00010;
  if (!pixelData || pixelData.encapsulatedPixelData) {
    return { error: "This DICOM file has no uncompressed image." };
  }
  const patientId = dataSet.string("x00100020")?.trim();
  if (!patientId) {
    return { error: "This DICOM file has no patient ID." };
  }
  if (patientId.toLowerCase() !== mrn.trim().toLowerCase()) {
    return { error: "This DICOM file is for a different patient." };
  }
  const dicomModality = dataSet.string("x00080060")?.trim().toUpperCase();
  const modality = dicomModality ? modalityMap[dicomModality] : examModality;
  if (!modality || modality !== examModality) {
    return { error: "This DICOM modality does not match the exam." };
  }
  const studyInstanceUid = dataSet.string("x0020000d")?.trim();
  const seriesInstanceUid = dataSet.string("x0020000e")?.trim();
  const sopInstanceUid = dataSet.string("x00080018")?.trim();
  if (!studyInstanceUid || !seriesInstanceUid || !sopInstanceUid) {
    return { error: "This DICOM file is missing a study, series, or image identifier." };
  }
  const samples = dataSet.uint16("x00280002") ?? 1;
  const photometric = dataSet.string("x00280004")?.trim().toUpperCase();
  const bits = dataSet.uint16("x00280100");
  if (samples !== 1 || (photometric !== "MONOCHROME1" && photometric !== "MONOCHROME2") || (bits !== 8 && bits !== 16)) {
    return { error: "Upload an uncompressed grayscale DICOM image, or a JPG/PNG." };
  }
  return {
    studyInstanceUid,
    seriesInstanceUid,
    sopInstanceUid,
    instanceNumber: dataSet.intString("x00200013") ?? 1,
    modality,
    bodyPart: dataSet.string("x00180015")?.trim() || "",
    studyDate: parseStudyDate(dataSet.string("x00080020")),
    windowCenter: dataSet.floatString("x00281050") ?? null,
    windowWidth: dataSet.floatString("x00281051") ?? null,
  };
}

export function readDicomPixels(bytes: Uint8Array): DicomPixels | null {
  let dataSet: dicomParser.DataSet;
  try {
    dataSet = dicomParser.parseDicom(bytes);
  } catch {
    return null;
  }
  const pixelElement = dataSet.elements.x7fe00010;
  const rows = dataSet.uint16("x00280010");
  const columns = dataSet.uint16("x00280011");
  const bits = dataSet.uint16("x00280100");
  if (!pixelElement || !rows || !columns || (bits !== 8 && bits !== 16)) {
    return null;
  }
  const byteArray = dataSet.byteArray;
  const start = pixelElement.dataOffset;
  const length = pixelElement.length;
  const copy = new Uint8Array(length);
  copy.set(byteArray.subarray(start, start + length));
  const signed = dataSet.uint16("x00280103") === 1;
  const pixels = bits === 8 ? copy : signed ? new Int16Array(copy.buffer, copy.byteOffset, length / 2) : new Uint16Array(copy.buffer, copy.byteOffset, length / 2);
  let min = Number(pixels[0] ?? 0);
  let max = min;
  for (const value of pixels) {
    if (value < min) min = value;
    if (value > max) max = value;
  }
  const width = dataSet.floatString("x00281051") ?? Math.max(max - min, 1);
  const center = dataSet.floatString("x00281050") ?? min + width / 2;
  return {
    pixels,
    rows,
    columns,
    min,
    max,
    windowCenter: center,
    windowWidth: width,
    slope: dataSet.floatString("x00281053") ?? 1,
    intercept: dataSet.floatString("x00281052") ?? 0,
    invert: dataSet.string("x00280004")?.trim().toUpperCase() === "MONOCHROME1",
  };
}

function parseStudyDate(value: string | undefined) {
  const match = /^(\d{4})(\d{2})(\d{2})$/.exec(value?.trim() ?? "");
  if (!match) {
    return null;
  }
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}
