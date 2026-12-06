import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { areaCatalog, areaKey, areaLabel, notifiableCatalog } from "./catalog";

export const ageGroups = ["0-4", "5-14", "15-24", "25-44", "45-64", "65+"] as const;

export type AgeGroup = (typeof ageGroups)[number];

export type HealthRange = { start: Date; end: Date; from: string; to: string };

type AreaRow = { governorate: string; city: string; district: string; latitude: number; longitude: number };

export function icdGroup(code: string) {
  const match = /^([A-Za-z]\d{2})/.exec(code.trim());
  return (match?.[1] ?? code.slice(0, 3)).toUpperCase();
}

export function ageGroupFor(dateOfBirth: Date, on: Date): AgeGroup {
  let years = on.getUTCFullYear() - dateOfBirth.getUTCFullYear();
  const month = on.getUTCMonth() - dateOfBirth.getUTCMonth();
  if (month < 0 || (month === 0 && on.getUTCDate() < dateOfBirth.getUTCDate())) {
    years -= 1;
  }
  if (years < 5) return "0-4";
  if (years < 15) return "5-14";
  if (years < 25) return "15-24";
  if (years < 45) return "25-44";
  if (years < 65) return "45-64";
  return "65+";
}

function stamp(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function parseDay(value: string | undefined) {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return date;
}

export function healthRange(fromRaw: string | undefined, toRaw: string | undefined): HealthRange {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const monthStart = new Date(today);
  monthStart.setDate(monthStart.getDate() - 34);
  let start = parseDay(fromRaw) ?? monthStart;
  let endDay = parseDay(toRaw) ?? today;
  if (start > endDay) {
    const swap = start;
    start = endDay;
    endDay = swap;
  }
  const maxEnd = new Date(start);
  maxEnd.setDate(maxEnd.getDate() + 365);
  if (endDay > maxEnd) endDay = maxEnd;
  return {
    start: new Date(Date.UTC(start.getFullYear(), start.getMonth(), start.getDate())),
    end: new Date(Date.UTC(endDay.getFullYear(), endDay.getMonth(), endDay.getDate())),
    from: stamp(start),
    to: stamp(endDay),
  };
}

export function surveillanceWeeks(now = new Date()) {
  const today = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const weekStart = new Date(today);
  weekStart.setUTCDate(weekStart.getUTCDate() - 6);
  const priorEnd = new Date(weekStart);
  priorEnd.setUTCDate(priorEnd.getUTCDate() - 1);
  const priorStart = new Date(priorEnd);
  priorStart.setUTCDate(priorStart.getUTCDate() - 27);
  return { today, weekStart, priorStart, priorEnd };
}

function diseaseFor(code: string, diseases: { name: string; prefix: string }[]) {
  const group = icdGroup(code);
  const matches = diseases.filter((disease) => group.startsWith(disease.prefix) || code.toUpperCase().startsWith(disease.prefix));
  matches.sort((left, right) => right.prefix.length - left.prefix.length);
  return matches[0] ?? null;
}

export async function syncPublicHealthCatalog() {
  await Promise.all([
    ...areaCatalog.map((area) =>
      prisma.area.upsert({
        where: {
          governorate_city_district: {
            governorate: area.governorate,
            city: area.city,
            district: area.district,
          },
        },
        update: { latitude: area.latitude, longitude: area.longitude },
        create: area,
      }),
    ),
    ...notifiableCatalog.map((disease) =>
      prisma.notifiableDisease.upsert({
        where: { prefix: disease.prefix },
        update: { name: disease.name },
        create: disease,
      }),
    ),
  ]);
}

function locate(areas: AreaRow[], governorate: string, city: string, district: string) {
  const wanted = {
    governorate: areaKey(governorate),
    city: areaKey(city),
    district: areaKey(district),
  };
  const indexed = areas.map((area) => ({
    area,
    governorate: areaKey(area.governorate),
    city: areaKey(area.city),
    district: areaKey(area.district),
  }));
  const exact = indexed.find(
    (area) => area.governorate === wanted.governorate && area.city === wanted.city && area.district === wanted.district,
  );
  if (exact) return exact.area;
  if (wanted.district) {
    const cityLevel = indexed.find(
      (area) => area.governorate === wanted.governorate && area.city === wanted.city && area.district === "" && wanted.city !== "",
    );
    if (cityLevel) return cityLevel.area;
  }
  if (wanted.city) {
    const namedCity = indexed.find((area) => area.governorate === wanted.governorate && area.city === wanted.city && area.district === "");
    if (namedCity) return namedCity.area;
  }
  return indexed.find((area) => area.governorate === wanted.governorate && area.city === "" && area.district === "")?.area ?? null;
}

export async function recordCaseFromDiagnosis(diagnosisId: string, userId: string) {
  await syncPublicHealthCatalog();
  const existing = await prisma.caseReport.findUnique({ where: { diagnosisId }, select: { id: true } });
  if (existing) return existing;
  const diagnosis = await prisma.diagnosis.findUnique({
    where: { id: diagnosisId },
    include: {
      encounter: {
        select: {
          visitDate: true,
          patient: { select: { dateOfBirth: true, sex: true, governorate: true, city: true, district: true } },
        },
      },
    },
  });
  if (!diagnosis) return null;
  const diseases = await prisma.notifiableDisease.findMany();
  const disease = diseaseFor(diagnosis.code, diseases);
  if (!disease) return null;
  const patient = diagnosis.encounter.patient;
  const created = await prisma.caseReport.create({
    data: {
      diagnosisId: diagnosis.id,
      disease: disease.name,
      code: diagnosis.code,
      sex: patient.sex,
      ageGroup: ageGroupFor(patient.dateOfBirth, diagnosis.encounter.visitDate),
      governorate: patient.governorate.trim(),
      city: patient.city.trim(),
      district: patient.district.trim(),
      occurredOn: diagnosis.encounter.visitDate,
    },
  });
  await logAction({
    userId,
    action: "CREATE",
    entity: "CaseReport",
    entityId: created.id,
    details: { disease: created.disease, code: created.code },
  });
  return created;
}

const sexLabels: Record<string, string> = { FEMALE: "Female", MALE: "Male", UNKNOWN: "Unknown" };

export function sexLabel(sex: string) {
  return sexLabels[sex] ?? sex;
}

export type MapPoint = { id: string; label: string; latitude: number; longitude: number; count: number };
export type AreaCount = { label: string; count: number; mapped: boolean };
export type CaseRow = {
  id: string;
  disease: string;
  code: string;
  sex: string;
  ageGroup: string;
  governorate: string;
  city: string;
  district: string;
  occurredOn: string;
};
export type OutbreakAlert = { disease: string; area: string; thisWeek: number; weeklyAverage: number };

export async function loadSurveillance(input: { from?: string; to?: string; group?: string; age?: string }) {
  await syncPublicHealthCatalog();
  const range = healthRange(input.from, input.to);
  const group = (input.group ?? "").trim().toUpperCase();
  const age = ageGroups.includes(input.age as AgeGroup) ? (input.age as AgeGroup) : "";
  const [areas, diseases, diagnoses, codes] = await Promise.all([
    prisma.area.findMany(),
    prisma.notifiableDisease.findMany({ orderBy: { name: "asc" } }),
    prisma.diagnosis.findMany({
      where: { deletedAt: null, encounter: { visitDate: { gte: range.start, lte: range.end } } },
      select: {
        code: true,
        encounter: {
          select: {
            visitDate: true,
            patient: { select: { dateOfBirth: true, governorate: true, city: true, district: true } },
          },
        },
      },
    }),
    prisma.icd10Code.findMany({ select: { code: true, description: true }, orderBy: { code: "asc" } }),
  ]);
  const groups = new Map<string, string>();
  for (const code of codes) {
    const prefix = icdGroup(code.code);
    if (!groups.has(prefix)) groups.set(prefix, code.description);
  }
  const filtered = diagnoses.filter((diagnosis) => {
    if (group && icdGroup(diagnosis.code) !== group) return false;
    const band = ageGroupFor(diagnosis.encounter.patient.dateOfBirth, diagnosis.encounter.visitDate);
    return !age || band === age;
  });
  const counts = new Map<string, AreaCount & { latitude?: number; longitude?: number }>();
  for (const diagnosis of filtered) {
    const patient = diagnosis.encounter.patient;
    const place = locate(areas, patient.governorate, patient.city, patient.district);
    const label = place ? areaLabel(place) : areaLabel(patient);
    const current = counts.get(label) ?? { label, count: 0, mapped: Boolean(place) };
    current.count += 1;
    if (place) {
      current.latitude = place.latitude;
      current.longitude = place.longitude;
    }
    counts.set(label, current);
  }
  const areaCounts = [...counts.values()].sort((left, right) => right.count - left.count || left.label.localeCompare(right.label));
  const points: MapPoint[] = areaCounts
    .filter((row) => row.mapped && row.latitude != null && row.longitude != null)
    .map((row) => ({
      id: row.label,
      label: row.label,
      latitude: row.latitude as number,
      longitude: row.longitude as number,
      count: row.count,
    }));
  const cases = await prisma.caseReport.findMany({
    where: {
      deletedAt: null,
      occurredOn: { gte: range.start, lte: range.end },
      ...(age ? { ageGroup: age } : {}),
    },
    orderBy: { occurredOn: "desc" },
  });
  const caseRows: CaseRow[] = cases
    .filter((item) => !group || icdGroup(item.code) === group)
    .map((item) => ({
      id: item.id,
      disease: item.disease,
      code: item.code,
      sex: sexLabel(item.sex),
      ageGroup: item.ageGroup,
      governorate: item.governorate,
      city: item.city,
      district: item.district,
      occurredOn: item.occurredOn.toISOString().slice(0, 10),
    }));
  return {
    range,
    group,
    age,
    diseases,
    groups: [...groups.entries()].map(([prefix, description]) => ({ prefix, description })),
    points,
    areaCounts,
    cases: caseRows,
    alerts: await outbreakAlerts(),
  };
}

export async function outbreakAlerts(): Promise<OutbreakAlert[]> {
  const { today, weekStart, priorStart, priorEnd } = surveillanceWeeks();
  const reports = await prisma.caseReport.findMany({
    where: { deletedAt: null, occurredOn: { gte: priorStart, lte: today } },
    select: { disease: true, governorate: true, city: true, district: true, occurredOn: true },
  });
  const buckets = new Map<string, { disease: string; area: string; thisWeek: number; prior: number }>();
  for (const report of reports) {
    const area = areaLabel(report);
    const key = `${report.disease}|${area}`;
    const current = buckets.get(key) ?? { disease: report.disease, area, thisWeek: 0, prior: 0 };
    if (report.occurredOn >= weekStart && report.occurredOn <= today) current.thisWeek += 1;
    else if (report.occurredOn >= priorStart && report.occurredOn <= priorEnd) current.prior += 1;
    buckets.set(key, current);
  }
  return [...buckets.values()]
    .filter((bucket) => bucket.thisWeek > 2 * (bucket.prior / 4))
    .map((bucket) => ({
      disease: bucket.disease,
      area: bucket.area,
      thisWeek: bucket.thisWeek,
      weeklyAverage: Math.round((bucket.prior / 4) * 10) / 10,
    }))
    .sort((left, right) => right.thisWeek - left.thisWeek || left.disease.localeCompare(right.disease));
}
