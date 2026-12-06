import type { Prisma } from "@prisma/client";
import { cdssRules } from "@/lib/cdss/rules";
import type { AppRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { invoiceTotals } from "../billing/money";
import { leaveTypeLabels } from "../hr/labels";
import { clinicalScope, medicinesOnly, sectionsFor, type ReportSection } from "./access";
import { dayLabel, eachDay, monthKey, utcDay, type ReportRange } from "./range";
import type { ReportGroup, ReportTable } from "./types";

const ruleNames = new Map(cdssRules.map((rule) => [rule.id, rule.name]));

function average(values: number[]) {
  if (values.length === 0) {
    return 0;
  }
  return Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10;
}

function percent(part: number, whole: number) {
  if (whole <= 0) {
    return 0;
  }
  return Math.round((part / whole) * 1000) / 10;
}

function money(amount: number) {
  return amount.toFixed(2);
}

function ruleName(ruleId: string) {
  return ruleNames.get(ruleId) ?? ruleId;
}

function ruleFromDetails(details: Prisma.JsonValue) {
  if (details && typeof details === "object" && !Array.isArray(details) && "ruleId" in details) {
    const value = details.ruleId;
    if (typeof value === "string" && value) {
      return value;
    }
  }
  return "unspecified";
}

function table(id: string, title: string, columns: ReportTable["columns"], rows: ReportTable["rows"]): ReportTable {
  return { id, title, columns, rows };
}

async function overview(range: ReportRange): Promise<ReportGroup> {
  const visitFrom = utcDay(range.start);
  const visitTo = utcDay(range.end);
  const [encounters, appointments, admitted, discharged, stays, beds] = await Promise.all([
    prisma.encounter.findMany({
      where: { visitDate: { gte: visitFrom, lte: visitTo } },
      select: { patientId: true, type: true },
    }),
    prisma.appointment.findMany({
      where: { startsAt: { gte: range.start, lte: range.end }, status: { not: "CANCELLED" } },
      select: { patientId: true },
    }),
    prisma.admission.count({ where: { admittedAt: { gte: range.start, lte: range.end } } }),
    prisma.admission.count({ where: { dischargedAt: { gte: range.start, lte: range.end } } }),
    prisma.bedStay.findMany({
      where: { startedAt: { lte: range.end }, OR: [{ endedAt: null }, { endedAt: { gte: range.start } }] },
      select: { bedId: true, startedAt: true, endedAt: true },
    }),
    prisma.bed.count(),
  ]);
  const patients = new Set<string>();
  for (const encounter of encounters) {
    patients.add(encounter.patientId);
  }
  for (const appointment of appointments) {
    patients.add(appointment.patientId);
  }
  const days = eachDay(range);
  const occupancy = days.map((day) => {
    const dayStart = new Date(day.getFullYear(), day.getMonth(), day.getDate());
    const dayEnd = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 23, 59, 59, 999);
    const occupied = new Set(
      stays
        .filter((stay) => stay.startedAt <= dayEnd && (stay.endedAt == null || stay.endedAt >= dayStart))
        .map((stay) => stay.bedId),
    );
    return { name: dayLabel(day), value: percent(occupied.size, beds) };
  });
  const emergency = encounters.filter((encounter) => encounter.type === "EMERGENCY").length;
  const outpatient = encounters.filter((encounter) => encounter.type === "OUTPATIENT").length;
  const occupancyAverage = average(occupancy.map((point) => point.value));
  const rows = [
    { metric: "Patients", value: patients.size },
    { metric: "Admissions", value: admitted },
    { metric: "Discharges", value: discharged },
    { metric: "Bed occupancy %", value: occupancyAverage },
    { metric: "Emergency visits", value: emergency },
    { metric: "Outpatient visits", value: outpatient },
  ];
  return {
    id: "overview",
    title: "Hospital overview",
    note: "Patients are people with a visit, an appointment that was not cancelled, or an admission in the selected dates. Bed occupancy is the average share of beds in use on each day.",
    cards: rows.map((row) => ({ label: row.metric, value: String(row.value) })),
    charts: [],
    tables: [
      table("overview", "Hospital overview", [
        { key: "metric", label: "Metric" },
        { key: "value", label: "Value" },
      ], rows),
    ],
  };
}

async function clinical(range: ReportRange, role: AppRole): Promise<ReportGroup> {
  const scope = clinicalScope(role);
  const cards: ReportGroup["cards"] = [];
  const charts: ReportGroup["charts"] = [];
  const tables: ReportTable[] = [];
  const visitFrom = utcDay(range.start);
  const visitTo = utcDay(range.end);

  if (scope === "all") {
    const diagnoses = await prisma.diagnosis.findMany({
      where: { deletedAt: null, encounter: { visitDate: { gte: visitFrom, lte: visitTo } } },
      include: { icd10: { select: { description: true } } },
    });
    const grouped = new Map<string, { code: string; description: string; count: number }>();
    for (const diagnosis of diagnoses) {
      const current = grouped.get(diagnosis.code) ?? {
        code: diagnosis.code,
        description: diagnosis.icd10.description,
        count: 0,
      };
      current.count += 1;
      grouped.set(diagnosis.code, current);
    }
    const top = [...grouped.values()].sort((left, right) => right.count - left.count || left.code.localeCompare(right.code)).slice(0, 10);
    cards.push({ label: "Diagnoses", value: String(diagnoses.length) });
    charts.push({
      title: "Top diagnoses",
      kind: "bar",
      points: top.map((row) => ({ name: row.code, value: row.count })),
    });
    tables.push(
      table(
        "diagnoses",
        "Top 10 diagnoses",
        [
          { key: "code", label: "ICD-10" },
          { key: "description", label: "Description" },
          { key: "count", label: "Count" },
        ],
        top,
      ),
    );
  }

  if (scope === "all" || scope === "lab") {
    const results = await prisma.labResult.findMany({
      where: { releasedAt: { gte: range.start, lte: range.end } },
      include: { order: { select: { labTest: { select: { name: true } } } } },
    });
    const byTest = new Map<string, number[]>();
    const critical = new Map<string, number>();
    for (const result of results) {
      const name = result.order.labTest?.name ?? "Lab test";
      const minutes = result.turnaroundMinutes ?? 0;
      byTest.set(name, [...(byTest.get(name) ?? []), minutes]);
      if (result.flag === "CRITICAL_HIGH" || result.flag === "CRITICAL_LOW") {
        const key = `${name}|${result.flag === "CRITICAL_HIGH" ? "Critical high" : "Critical low"}`;
        critical.set(key, (critical.get(key) ?? 0) + 1);
      }
    }
    const labRows = [...byTest.entries()]
      .map(([name, minutes]) => ({ test: name, count: minutes.length, minutes: average(minutes) }))
      .sort((left, right) => left.test.localeCompare(right.test));
    const criticalRows = [...critical.entries()]
      .map(([key, count]) => {
        const [test, flag] = key.split("|");
        return { test, flag, count };
      })
      .sort((left, right) => right.count - left.count || left.test.localeCompare(right.test));
    const allMinutes = results.map((result) => result.turnaroundMinutes ?? 0);
    cards.push({ label: "Lab turnaround (min)", value: String(average(allMinutes)) });
    cards.push({ label: "Critical results", value: String(criticalRows.reduce((sum, row) => sum + row.count, 0)) });
    tables.push(
      table("lab-turnaround", "Lab turnaround", [
        { key: "test", label: "Test" },
        { key: "count", label: "Released" },
        { key: "minutes", label: "Average minutes" },
      ], labRows),
    );
    tables.push(
      table("critical-results", "Critical results", [
        { key: "test", label: "Test" },
        { key: "flag", label: "Flag" },
        { key: "count", label: "Count" },
      ], criticalRows),
    );
  }

  if (scope === "all" || scope === "imaging") {
    const studies = await prisma.radiologyStudy.findMany({
      where: { deliveredAt: { gte: range.start, lte: range.end } },
      include: { order: { select: { orderedAt: true, radiologyExam: { select: { name: true } } } } },
    });
    const byExam = new Map<string, number[]>();
    for (const study of studies) {
      if (!study.deliveredAt) {
        continue;
      }
      const name = study.order.radiologyExam?.name ?? "Imaging";
      const minutes = Math.max(0, Math.round((study.deliveredAt.getTime() - study.order.orderedAt.getTime()) / 60_000));
      byExam.set(name, [...(byExam.get(name) ?? []), minutes]);
    }
    const imagingRows = [...byExam.entries()]
      .map(([exam, minutes]) => ({ exam, count: minutes.length, minutes: average(minutes) }))
      .sort((left, right) => left.exam.localeCompare(right.exam));
    const allMinutes = [...byExam.values()].flat();
    cards.push({ label: "Radiology turnaround (min)", value: String(average(allMinutes)) });
    tables.push(
      table("radiology-turnaround", "Radiology turnaround", [
        { key: "exam", label: "Exam" },
        { key: "count", label: "Delivered" },
        { key: "minutes", label: "Average minutes" },
      ], imagingRows),
    );
  }

  if (scope === "all") {
    const [alerts, overrides] = await Promise.all([
      prisma.auditLog.findMany({
        where: { action: "CREATE", entity: "CdssAlert", timestamp: { gte: range.start, lte: range.end } },
        select: { details: true },
      }),
      prisma.cdssOverride.findMany({
        where: { createdAt: { gte: range.start, lte: range.end } },
        select: { ruleId: true },
      }),
    ]);
    const byRule = new Map<string, { alerts: number; overrides: number }>();
    for (const alert of alerts) {
      const name = ruleName(ruleFromDetails(alert.details));
      const current = byRule.get(name) ?? { alerts: 0, overrides: 0 };
      current.alerts += 1;
      byRule.set(name, current);
    }
    for (const override of overrides) {
      const name = ruleName(override.ruleId);
      const current = byRule.get(name) ?? { alerts: 0, overrides: 0 };
      current.overrides += 1;
      byRule.set(name, current);
    }
    const rate = percent(overrides.length, alerts.length + overrides.length);
    cards.push({ label: "CDSS alerts", value: String(alerts.length) });
    cards.push({ label: "CDSS override rate", value: `${rate}%` });
    tables.push(
      table(
        "cdss",
        "Decision support",
        [
          { key: "rule", label: "Rule" },
          { key: "alerts", label: "Alerts" },
          { key: "overrides", label: "Overrides" },
        ],
        [...byRule.entries()]
          .map(([rule, counts]) => ({ rule, alerts: counts.alerts, overrides: counts.overrides }))
          .sort((left, right) => left.rule.localeCompare(right.rule)),
      ),
    );
  }

  const note =
    scope === "lab"
      ? "Lab turnaround uses the minutes stored when a result is released. A critical flag is more than one full range-width past the reference range."
      : scope === "imaging"
        ? "Radiology turnaround is the time from the order to delivery."
        : "Lab turnaround uses the minutes stored when a result is released. Radiology turnaround is the time from the order to delivery. Decision-support alerts are the critical-result and early-warning events that were stored. The override rate is overrides divided by those alerts plus overrides.";
  return {
    id: "clinical",
    title: "Clinical",
    note,
    cards,
    charts,
    tables,
  };
}

async function operations(range: ReportRange): Promise<ReportGroup> {
  const now = new Date();
  const cutoff = now < range.end ? now : range.end;
  const [discharged, appointments, stays, beds] = await Promise.all([
    prisma.admission.findMany({
      where: { dischargedAt: { gte: range.start, lte: range.end } },
      select: { admittedAt: true, dischargedAt: true },
    }),
    prisma.appointment.groupBy({
      by: ["status"],
      where: { startsAt: { gte: range.start, lte: cutoff }, status: { not: "CANCELLED" } },
      _count: { _all: true },
    }),
    prisma.bedStay.findMany({
      where: { startedAt: { lte: range.end }, OR: [{ endedAt: null }, { endedAt: { gte: range.start } }] },
      select: { bedId: true, startedAt: true, endedAt: true },
    }),
    prisma.bed.count(),
  ]);
  const stayDays = discharged.map((stay) => {
    const end = stay.dischargedAt ?? range.end;
    return Math.max(0, Math.round(((end.getTime() - stay.admittedAt.getTime()) / 86_400_000) * 10) / 10);
  });
  const los = average(stayDays);
  const statusLabels: Record<string, string> = {
    BOOKED: "Booked",
    CHECKED_IN: "Checked in",
    IN_CONSULTATION: "In consultation",
    COMPLETED: "Completed",
    NO_SHOW: "No-show",
  };
  const appointmentRows = appointments
    .map((row) => ({ status: statusLabels[row.status] ?? row.status, count: row._count._all }))
    .sort((left, right) => left.status.localeCompare(right.status));
  const considered = appointmentRows.reduce((sum, row) => sum + row.count, 0);
  const noShows = appointmentRows.find((row) => row.status === "No-show")?.count ?? 0;
  const days = eachDay(range);
  const occupancy = days.map((day) => {
    const dayStart = new Date(day.getFullYear(), day.getMonth(), day.getDate());
    const dayEnd = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 23, 59, 59, 999);
    const occupied = new Set(
      stays
        .filter((stay) => stay.startedAt <= dayEnd && (stay.endedAt == null || stay.endedAt >= dayStart))
        .map((stay) => stay.bedId),
    );
    return { day: dayLabel(day), occupancy: percent(occupied.size, beds) };
  });
  return {
    id: "operations",
    title: "Operations",
    note: "Length of stay uses stays discharged in the selected dates. The no-show rate ignores cancelled visits and visits that have not started yet.",
    cards: [
      { label: "Average length of stay (days)", value: String(los) },
      { label: "Discharges", value: String(discharged.length) },
      { label: "No-show rate", value: `${percent(noShows, considered)}%` },
    ],
    charts: [{ title: "Bed occupancy %", kind: "line", points: occupancy.map((row) => ({ name: row.day, value: row.occupancy })) }],
    tables: [
      table("length-of-stay", "Length of stay", [
        { key: "discharges", label: "Discharges" },
        { key: "days", label: "Average days" },
      ], [{ discharges: discharged.length, days: los }]),
      table("occupancy", "Bed occupancy", [
        { key: "day", label: "Day" },
        { key: "occupancy", label: "Occupancy %" },
      ], occupancy),
      table("appointments", "Appointments", [
        { key: "status", label: "Status" },
        { key: "count", label: "Count" },
      ], appointmentRows),
    ],
  };
}

async function finance(range: ReportRange): Promise<ReportGroup> {
  const [charges, invoices, claims] = await Promise.all([
    prisma.charge.findMany({
      where: { createdAt: { gte: range.start, lte: range.end } },
      select: { amount: true, departmentName: true, createdAt: true },
    }),
    prisma.invoice.findMany({
      include: { lines: { select: { amount: true } }, payments: { select: { kind: true, amount: true } }, payer: { select: { coveragePercent: true } } },
    }),
    prisma.insuranceClaim.groupBy({
      by: ["status"],
      where: { createdAt: { gte: range.start, lte: range.end } },
      _count: { _all: true },
    }),
  ]);
  const byDepartment = new Map<string, number>();
  const byMonth = new Map<string, number>();
  for (const charge of charges) {
    const department = charge.departmentName || "Unassigned";
    byDepartment.set(department, Math.round(((byDepartment.get(department) ?? 0) + charge.amount) * 100) / 100);
    const month = monthKey(charge.createdAt);
    byMonth.set(month, Math.round(((byMonth.get(month) ?? 0) + charge.amount) * 100) / 100);
  }
  const departmentRows = [...byDepartment.entries()]
    .map(([department, amount]) => ({ department, amount }))
    .sort((left, right) => left.department.localeCompare(right.department));
  const monthRows = [...byMonth.entries()]
    .map(([month, amount]) => ({ month, amount }))
    .sort((left, right) => left.month.localeCompare(right.month));
  const patientIds = [...new Set(invoices.map((invoice) => invoice.patientId))];
  const patients = await prisma.patient.findMany({
    where: { id: { in: patientIds } },
    select: { id: true, fullName: true, mrn: true },
  });
  const names = new Map(patients.map((patient) => [patient.id, patient]));
  const outstanding = invoices
    .map((invoice) => ({
      number: invoice.number,
      patient: names.get(invoice.patientId)?.fullName ?? "",
      mrn: names.get(invoice.patientId)?.mrn ?? "",
      balance: invoiceTotals(invoice).patientBalance,
    }))
    .filter((row) => row.balance > 0.009)
    .sort((left, right) => right.balance - left.balance);
  const outstandingTotal = outstanding.reduce((sum, row) => sum + row.balance, 0);
  const claimLabels: Record<string, string> = {
    DRAFT: "Draft",
    SUBMITTED: "Submitted",
    APPROVED: "Approved",
    REJECTED: "Rejected",
    PAID: "Paid",
  };
  const claimRows = claims
    .map((row) => ({ status: claimLabels[row.status] ?? row.status, count: row._count._all }))
    .sort((left, right) => left.status.localeCompare(right.status));
  const claimTotal = claimRows.reduce((sum, row) => sum + row.count, 0);
  const rejected = claimRows.find((row) => row.status === "Rejected")?.count ?? 0;
  const revenue = departmentRows.reduce((sum, row) => sum + row.amount, 0);
  return {
    id: "finance",
    title: "Finance",
    note: "Revenue is the sum of charges posted in the selected dates. Outstanding balances are unpaid patient shares now, including invoices from earlier dates. Claim rejection uses claims created in the selected dates.",
    cards: [
      { label: "Revenue", value: money(revenue) },
      { label: "Outstanding", value: money(outstandingTotal) },
      { label: "Claim rejection rate", value: `${percent(rejected, claimTotal)}%` },
    ],
    charts: [
      { title: "Revenue by department", kind: "bar", points: departmentRows.map((row) => ({ name: row.department, value: row.amount })) },
      { title: "Revenue by month", kind: "bar", points: monthRows.map((row) => ({ name: row.month, value: row.amount })) },
    ],
    tables: [
      table("revenue-department", "Revenue by department", [
        { key: "department", label: "Department" },
        { key: "amount", label: "Amount" },
      ], departmentRows),
      table("revenue-month", "Revenue by month", [
        { key: "month", label: "Month" },
        { key: "amount", label: "Amount" },
      ], monthRows),
      table("outstanding", "Outstanding balances", [
        { key: "number", label: "Invoice" },
        { key: "patient", label: "Patient" },
        { key: "mrn", label: "MRN" },
        { key: "balance", label: "Balance" },
      ], outstanding.map((row) => ({ ...row, balance: Math.round(row.balance * 100) / 100 }))),
      table("claims", "Claims", [
        { key: "status", label: "Status" },
        { key: "count", label: "Count" },
      ], claimRows),
    ],
  };
}

async function inventory(_range: ReportRange, role: AppRole): Promise<ReportGroup> {
  const medicine = medicinesOnly(role);
  const today = utcDay(new Date());
  const soon = new Date(today);
  soon.setUTCDate(soon.getUTCDate() + 90);
  const itemWhere = medicine ? { category: "MEDICINE" as const } : {};
  const [items, batches] = await Promise.all([
    prisma.inventoryItem.findMany({
      where: itemWhere,
      include: { batches: { select: { quantity: true, expiryDate: true, unitCost: true } } },
      orderBy: { name: "asc" },
    }),
    prisma.stockBatch.findMany({
      where: { quantity: { gt: 0 }, expiryDate: { gte: today, lte: soon }, ...(medicine ? { item: { category: "MEDICINE" } } : {}) },
      include: { item: { select: { name: true } }, store: { select: { name: true } } },
      orderBy: { expiryDate: "asc" },
    }),
  ]);
  const categoryLabels: Record<string, string> = {
    MEDICINE: "Medicine",
    CONSUMABLE: "Consumable",
    DEVICE: "Device",
    LAB_REAGENT: "Lab reagent",
  };
  const valueByCategory = new Map<string, number>();
  let stockValue = 0;
  const low: { item: string; category: string; onHand: number; reorder: number }[] = [];
  for (const item of items) {
    let onHand = 0;
    for (const batch of item.batches) {
      if (batch.quantity <= 0) {
        continue;
      }
      stockValue += batch.quantity * batch.unitCost;
      const category = categoryLabels[item.category] ?? item.category;
      valueByCategory.set(category, (valueByCategory.get(category) ?? 0) + batch.quantity * batch.unitCost);
      if (!batch.expiryDate || batch.expiryDate >= today) {
        onHand += batch.quantity;
      }
    }
    if (onHand < item.reorderLevel) {
      low.push({
        item: item.name,
        category: categoryLabels[item.category] ?? item.category,
        onHand,
        reorder: item.reorderLevel,
      });
    }
  }
  const valueRows = [...valueByCategory.entries()]
    .map(([category, amount]) => ({ category, amount: Math.round(amount * 100) / 100 }))
    .sort((left, right) => left.category.localeCompare(right.category));
  const expiring = batches.map((batch) => ({
    item: batch.item.name,
    batch: batch.batchNumber,
    store: batch.store.name,
    quantity: batch.quantity,
    expiry: batch.expiryDate ? batch.expiryDate.toISOString().slice(0, 10) : "",
  }));
  return {
    id: "inventory",
    title: "Inventory",
    note: medicine
      ? "These figures are medicines in the stores now. Expiring means a batch date within the next 90 days. The date range does not change stock on hand."
      : "These figures are the stores as they are now. Expiring means a batch date within the next 90 days. Stock value includes quantity that is still on hand.",
    cards: [
      { label: "Stock value", value: money(stockValue) },
      { label: "Below reorder", value: String(low.length) },
      { label: "Expiring batches", value: String(expiring.length) },
    ],
    charts: [{ title: "Stock value by category", kind: "bar", points: valueRows.map((row) => ({ name: row.category, value: row.amount })) }],
    tables: [
      table("stock", "Stock value", [
        { key: "category", label: "Category" },
        { key: "amount", label: "Value" },
      ], valueRows),
      table("reorder", "Below reorder level", [
        { key: "item", label: "Item" },
        { key: "category", label: "Category" },
        { key: "onHand", label: "On hand" },
        { key: "reorder", label: "Reorder level" },
      ], low),
      table("expiring", "Expiring items", [
        { key: "item", label: "Item" },
        { key: "batch", label: "Batch" },
        { key: "store", label: "Store" },
        { key: "quantity", label: "Quantity" },
        { key: "expiry", label: "Expiry" },
      ], expiring),
    ],
  };
}

async function hr(range: ReportRange): Promise<ReportGroup> {
  const today = utcDay(new Date());
  const licenseUntil = new Date(today);
  licenseUntil.setUTCDate(licenseUntil.getUTCDate() + 30);
  const from = utcDay(range.start);
  const to = utcDay(range.end);
  const [employees, leave, licenses] = await Promise.all([
    prisma.employee.findMany({
      where: { active: true },
      select: { department: { select: { name: true } } },
    }),
    prisma.leaveRequest.findMany({
      where: { status: "APPROVED", startDate: { lte: to }, endDate: { gte: from } },
      include: { employee: { select: { fullName: true, department: { select: { name: true } } } } },
      orderBy: { startDate: "asc" },
    }),
    prisma.employee.findMany({
      where: { active: true, licenseExpiry: { lte: licenseUntil } },
      select: { fullName: true, jobTitle: true, licenseExpiry: true, department: { select: { name: true } } },
      orderBy: { licenseExpiry: "asc" },
    }),
  ]);
  const byDepartment = new Map<string, number>();
  for (const employee of employees) {
    const name = employee.department.name;
    byDepartment.set(name, (byDepartment.get(name) ?? 0) + 1);
  }
  const staffRows = [...byDepartment.entries()]
    .map(([department, count]) => ({ department, count }))
    .sort((left, right) => left.department.localeCompare(right.department));
  const leaveRows = leave.map((request) => ({
    employee: request.employee.fullName,
    department: request.employee.department.name,
    type: leaveTypeLabels[request.type as keyof typeof leaveTypeLabels] ?? request.type,
    start: request.startDate.toISOString().slice(0, 10),
    end: request.endDate.toISOString().slice(0, 10),
  }));
  const licenseRows = licenses.map((employee) => ({
    employee: employee.fullName,
    department: employee.department.name,
    title: employee.jobTitle,
    expiry: employee.licenseExpiry ? employee.licenseExpiry.toISOString().slice(0, 10) : "",
  }));
  return {
    id: "hr",
    title: "HR",
    note: "Staff counts are active employees now. Leave is approved leave that overlaps the selected dates. Licenses are those due within 30 days, including dates already past. The license number is not shown.",
    cards: [
      { label: "Active staff", value: String(employees.length) },
      { label: "Leave in range", value: String(leaveRows.length) },
      { label: "Licenses expiring", value: String(licenseRows.length) },
    ],
    charts: [{ title: "Staff by department", kind: "bar", points: staffRows.map((row) => ({ name: row.department, value: row.count })) }],
    tables: [
      table("staff", "Staff by department", [
        { key: "department", label: "Department" },
        { key: "count", label: "Staff" },
      ], staffRows),
      table("leave", "Leave", [
        { key: "employee", label: "Employee" },
        { key: "department", label: "Department" },
        { key: "type", label: "Type" },
        { key: "start", label: "Start" },
        { key: "end", label: "End" },
      ], leaveRows),
      table("licenses", "Licenses expiring", [
        { key: "employee", label: "Employee" },
        { key: "department", label: "Department" },
        { key: "title", label: "Job title" },
        { key: "expiry", label: "Expiry" },
      ], licenseRows),
    ],
  };
}

const loaders: Record<ReportSection, (range: ReportRange, role: AppRole) => Promise<ReportGroup>> = {
  overview,
  clinical,
  operations,
  finance,
  inventory,
  hr,
};

export async function loadDashboard(role: AppRole, range: ReportRange) {
  const groups = await Promise.all(sectionsFor(role).map((section) => loaders[section](range, role)));
  return { from: range.from, to: range.to, groups };
}

export function findTable(groups: ReportGroup[], id: string) {
  for (const group of groups) {
    const match = group.tables.find((item) => item.id === id);
    if (match) {
      return match;
    }
  }
  return null;
}
