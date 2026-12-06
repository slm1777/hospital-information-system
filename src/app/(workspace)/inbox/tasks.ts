import type { AppRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { invoiceTotals } from "../(modules)/billing/money";
import { endOfLocalDay, startOfLocalDay } from "../(modules)/appointments/time";

export type InboxTask = {
  id: string;
  title: string;
  detail: string;
  href: string;
  reviewOrderId?: string;
};

async function labNewOrders(): Promise<InboxTask[]> {
  const orders = await prisma.order.findMany({
    where: { type: "LAB", status: "ORDERED" },
    orderBy: { orderedAt: "asc" },
    take: 30,
    include: { patient: { select: { mrn: true, fullName: true } }, labTest: { select: { name: true } } },
  });
  return orders.map((order) => ({
    id: order.id,
    title: order.labTest?.name ?? "Lab order",
    detail: `${order.patient.fullName} · ${order.patient.mrn}`,
    href: "/laboratory",
  }));
}

async function resultsToVerify(): Promise<InboxTask[]> {
  const results = await prisma.labResult.findMany({
    where: { releasedAt: null },
    orderBy: { enteredAt: "asc" },
    take: 30,
    include: { order: { include: { patient: { select: { mrn: true, fullName: true } }, labTest: { select: { name: true } } } } },
  });
  return results.map((result) => ({
    id: result.id,
    title: result.order.labTest?.name ?? "Result to verify",
    detail: `${result.order.patient.fullName} · ${result.order.patient.mrn}`,
    href: "/laboratory",
  }));
}

async function radiologyWork(): Promise<InboxTask[]> {
  const orders = await prisma.order.findMany({
    where: { type: "RADIOLOGY", status: { in: ["ORDERED", "IN_PROGRESS"] } },
    orderBy: { orderedAt: "asc" },
    take: 30,
    include: {
      patient: { select: { mrn: true, fullName: true } },
      radiologyExam: { select: { name: true } },
      radiologyStudy: { select: { status: true } },
    },
  });
  return orders.map((order) => ({
    id: order.id,
    title: order.radiologyExam?.name ?? "Imaging exam",
    detail: `${order.patient.fullName} · ${order.radiologyStudy?.status ?? "ORDERED"}`,
    href: "/radiology",
  }));
}

async function resultsToReview(doctorId: string): Promise<InboxTask[]> {
  const orders = await prisma.order.findMany({
    where: { orderedById: doctorId, type: { in: ["LAB", "RADIOLOGY"] }, status: "COMPLETED" },
    orderBy: { updatedAt: "desc" },
    take: 40,
    include: { patient: { select: { id: true, mrn: true, fullName: true } }, labTest: { select: { name: true } }, radiologyExam: { select: { name: true } } },
  });
  const reviewed = await prisma.workflowEvent.findMany({
    where: { workflow: "review", toStatus: "reviewed", subjectId: { in: orders.map((order) => order.id) } },
    select: { subjectId: true },
  });
  const seen = new Set(reviewed.map((event) => event.subjectId));
  return orders
    .filter((order) => !seen.has(order.id))
    .slice(0, 20)
    .map((order) => ({
      id: order.id,
      title: order.labTest?.name ?? order.radiologyExam?.name ?? "Result",
      detail: `${order.patient.fullName} · ${order.patient.mrn}`,
      href: `/patients/${order.patient.id}?tab=${order.type === "LAB" ? "results" : "imaging"}`,
      reviewOrderId: order.id,
    }));
}

async function consultQueue(doctorId: string): Promise<InboxTask[]> {
  const now = new Date();
  const appointments = await prisma.appointment.findMany({
    where: { doctorId, status: "CHECKED_IN", startsAt: { gte: startOfLocalDay(now), lte: endOfLocalDay(now) } },
    orderBy: { startsAt: "asc" },
    include: { patient: { select: { fullName: true, mrn: true } } },
  });
  return appointments.map((appointment) => ({
    id: appointment.id,
    title: "Consultation waiting",
    detail: `${appointment.patient.fullName} · ${appointment.patient.mrn}`,
    href: `/journey/appointments/${appointment.id}`,
  }));
}

async function receptionQueue(): Promise<InboxTask[]> {
  const now = new Date();
  const appointments = await prisma.appointment.findMany({
    where: { status: "BOOKED", startsAt: { gte: startOfLocalDay(now), lte: endOfLocalDay(now) } },
    orderBy: { startsAt: "asc" },
    take: 30,
    include: { patient: { select: { fullName: true, mrn: true } } },
  });
  return appointments.map((appointment) => ({
    id: appointment.id,
    title: "Check in",
    detail: `${appointment.patient.fullName} · ${appointment.patient.mrn}`,
    href: "/appointments/today",
  }));
}

async function pharmacyQueue(): Promise<InboxTask[]> {
  const orders = await prisma.order.findMany({
    where: { type: "MEDICATION", status: { in: ["ORDERED", "IN_PROGRESS"] } },
    orderBy: { orderedAt: "asc" },
    take: 30,
    include: { patient: { select: { fullName: true, mrn: true } } },
  });
  return orders.map((order) => ({
    id: order.id,
    title: order.medicationName || "Medication order",
    detail: `${order.patient.fullName} · ${order.patient.mrn}`,
    href: "/pharmacy",
  }));
}

async function marQueue(): Promise<InboxTask[]> {
  const now = new Date();
  const doses = await prisma.marDose.findMany({
    where: { givenAt: null, scheduledAt: { lte: now }, order: { encounter: { admission: { status: "ADMITTED" } } } },
    orderBy: { scheduledAt: "asc" },
    take: 30,
    include: { order: { include: { patient: { select: { fullName: true, mrn: true } }, encounter: { select: { admission: { select: { id: true } } } } } } },
  });
  return doses.map((dose) => ({
    id: dose.id,
    title: dose.order.medicationName || "Dose due",
    detail: `${dose.order.patient.fullName} · ${dose.order.patient.mrn}`,
    href: `/pharmacy/mar/${dose.order.encounter.admission?.id ?? ""}`,
  }));
}

async function invoiceQueue(): Promise<InboxTask[]> {
  const invoices = await prisma.invoice.findMany({
    orderBy: { createdAt: "desc" },
    take: 40,
    include: { lines: { select: { amount: true } }, payments: { select: { kind: true, amount: true } }, payer: { select: { coveragePercent: true } } },
  });
  return invoices
    .filter((invoice) => invoiceTotals(invoice).patientBalance > 0.009)
    .slice(0, 20)
    .map((invoice) => ({
      id: invoice.id,
      title: invoice.number,
      detail: `Balance ${invoiceTotals(invoice).patientBalance.toFixed(2)}`,
      href: `/billing/invoices/${invoice.id}`,
    }));
}

export async function tasksFor(role: AppRole, userId: string) {
  if (role === "ADMIN") {
    const [lab, verify, imaging, review, consults, reception, pharmacy, mar, invoices] = await Promise.all([
      labNewOrders(),
      resultsToVerify(),
      radiologyWork(),
      resultsToReview(userId),
      consultQueue(userId),
      receptionQueue(),
      pharmacyQueue(),
      marQueue(),
      invoiceQueue(),
    ]);
    return [...reception, ...consults, ...lab, ...verify, ...imaging, ...pharmacy, ...mar, ...review, ...invoices];
  }
  if (role === "LAB_TECH") return labNewOrders();
  if (role === "PATHOLOGIST") return resultsToVerify();
  if (role === "RADIOLOGIST") return radiologyWork();
  if (role === "DOCTOR") {
    const [consults, review] = await Promise.all([consultQueue(userId), resultsToReview(userId)]);
    return [...consults, ...review];
  }
  if (role === "NURSE") return marQueue();
  if (role === "RECEPTIONIST") return receptionQueue();
  if (role === "PHARMACIST") return pharmacyQueue();
  if (role === "ACCOUNTANT") return invoiceQueue();
  return [];
}
