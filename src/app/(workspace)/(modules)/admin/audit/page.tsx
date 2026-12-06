import Link from "next/link";
import { Suspense } from "react";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { auditActions, logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";

const fieldClassName =
  "h-9 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none focus-visible:border-blue-500 focus-visible:ring-3 focus-visible:ring-blue-200";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const filtersSchema = z.object({
  userId: z.string().trim().max(40).optional(),
  patient: z.string().trim().max(40).optional(),
  action: z.enum(["", ...auditActions]).optional(),
  from: z.union([day, z.literal("")]).optional(),
  to: z.union([day, z.literal("")]).optional(),
});

export default function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ userId?: string; patient?: string; action?: string; from?: string; to?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <AuditLog params={searchParams} />
    </Suspense>
  );
}

async function AuditLog({
  params,
}: {
  params: Promise<{ userId?: string; patient?: string; action?: string; from?: string; to?: string }>;
}) {
  const actor = await requireModule("admin");
  const raw = await params;
  const parsed = filtersSchema.safeParse({
    userId: raw.userId ?? "",
    patient: raw.patient ?? "",
    action: raw.action ?? "",
    from: raw.from ?? "",
    to: raw.to ?? "",
  });
  const filters = parsed.success
    ? parsed.data
    : { userId: "", patient: "", action: "" as const, from: "", to: "" };

  const userId =
    filters.userId && (await prisma.user.findUnique({ where: { id: filters.userId }, select: { id: true } }))
      ? filters.userId
      : "";
  const mrn = filters.patient && /^MRN-\d{6}$/.test(filters.patient) ? filters.patient : "";
  const patient = mrn ? await prisma.patient.findUnique({ where: { mrn }, select: { id: true, mrn: true } }) : null;
  const patientHint = filters.patient && !mrn ? "Enter a medical record number such as MRN-000001." : "";
  const action = filters.action || "";
  const from = filters.from ? new Date(`${filters.from}T00:00:00.000Z`) : null;
  const to = filters.to ? new Date(`${filters.to}T23:59:59.999Z`) : null;

  const where: Prisma.AuditLogWhereInput = {};
  if (userId) where.userId = userId;
  if (action) where.action = action;
  if (from || to) {
    where.timestamp = { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) };
  }
  if (patient) {
    where.OR = [
      { patientId: patient.id },
      { entity: "Patient", entityId: patient.id },
      { entity: "EmrChart", entityId: patient.id },
      { details: { path: "patientId", equals: patient.id } },
    ];
  }

  const [users, rows] = await Promise.all([
    prisma.user.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, role: true } }),
    prisma.auditLog.findMany({
      where,
      orderBy: { timestamp: "desc" },
      take: 100,
      include: { user: { select: { name: true } } },
    }),
  ]);
  const glassIds = rows.filter((row) => row.entity === "BreakGlass").map((row) => row.entityId);
  const glasses = glassIds.length
    ? await prisma.breakGlass.findMany({
        where: { id: { in: glassIds } },
        select: { id: true, reason: true, patient: { select: { mrn: true } } },
      })
    : [];
  const reasonById = new Map(glasses.map((glass) => [glass.id, glass]));

  await logAction({
    userId: actor.id,
    action: "VIEW",
    entity: "AuditLog",
    entityId: "list",
    details: {
      ...(action ? { action } : {}),
      ...(filters.from ? { from: filters.from } : {}),
      ...(filters.to ? { to: filters.to } : {}),
    },
  });

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-blue-950">Audit log</h1>
          <p className="text-sm text-slate-600">The latest 100 events. Break-the-glass access is highlighted.</p>
        </div>
        <Link href="/admin" className="text-sm text-blue-800">
          Back to admin
        </Link>
      </div>

      <form className="grid gap-3 rounded-lg border border-blue-100 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <label className="flex flex-col gap-1.5 text-sm">
          User
          <select className={fieldClassName} name="userId" defaultValue={userId}>
            <option value="">Anyone</option>
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          Patient
          <input className={fieldClassName} name="patient" defaultValue={filters.patient ?? ""} placeholder="MRN-000001" />
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          Action
          <select className={fieldClassName} name="action" defaultValue={action}>
            <option value="">Any</option>
            {auditActions.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          From
          <input className={fieldClassName} type="date" name="from" defaultValue={filters.from ?? ""} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          To
          <input className={fieldClassName} type="date" name="to" defaultValue={filters.to ?? ""} />
        </label>
        <button type="submit" className="h-9 rounded-lg bg-blue-800 px-3 text-sm font-medium text-white sm:col-span-2 lg:col-span-1">
          Filter
        </button>
      </form>
      {patientHint ? <p className="text-sm text-slate-600">{patientHint}</p> : null}
      {mrn && !patient ? <p className="text-sm text-slate-600">No patient has that medical record number.</p> : null}

      <ul className="flex flex-col gap-2">
        {rows.map((row) => {
          const glass = row.entity === "BreakGlass" ? reasonById.get(row.entityId) : undefined;
          const highlighted = glass || detailsFlag(row.details);
          return (
            <li
              key={row.id}
              className={
                highlighted
                  ? "rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm"
                  : "rounded-lg border border-blue-100 bg-white px-4 py-3 text-sm"
              }
            >
              <p className="font-medium text-blue-950">
                {highlighted ? "Break the glass · " : ""}
                {row.action} {row.entity}
              </p>
              <p className="text-slate-600">
                {row.user?.name ?? "Unknown user"}
                {" · "}
                {row.timestamp.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
                {glass ? ` · ${glass.patient.mrn}` : ""}
              </p>
              {glass ? <p className="mt-1 text-amber-950">{glass.reason}</p> : null}
            </li>
          );
        })}
      </ul>
    </main>
  );
}

function detailsFlag(details: Prisma.JsonValue | null) {
  return Boolean(details && typeof details === "object" && !Array.isArray(details) && "breakGlass" in details && details.breakGlass === true);
}
