import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { pharmacyStockFor } from "../../inventory/stock";
import { canDispense } from "../access";
import { DispenseForm, RejectForm, VerifyForm } from "../forms";
import { PharmacyNav } from "../nav";
import { reviewAlerts } from "../records";
import { formatWhen, money } from "../time";

export default function PharmacyOrderPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <PharmacyOrder params={params} />
    </Suspense>
  );
}

async function PharmacyOrder({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireModule("pharmacy");
  const { id } = await params;
  const order = await prisma.order.findFirst({
    where: { id, type: "MEDICATION" },
    include: {
      patient: { select: { id: true, fullName: true, mrn: true } },
      formularyDrug: true,
      pharmacyFill: { include: { charge: true, verifiedBy: { select: { name: true } }, dispensedBy: { select: { name: true } } } },
      encounter: { select: { type: true } },
    },
  });
  if (!order) {
    notFound();
  }
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "PharmacyFill",
    entityId: order.pharmacyFill?.id ?? order.id,
    details: { orderId: order.id, patientId: order.patientId },
  });
  const alerts = order.status === "ORDERED" ? await reviewAlerts(order.id) : [];
  const dispense = canDispense(user.role);
  const drug = order.formularyDrug;
  const stock = drug ? await pharmacyStockFor(drug.id) : 0;

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <PharmacyNav current="worklist" />
      <div>
        <p className="text-sm font-medium text-blue-800">{order.patient.mrn}</p>
        <h1 className="text-2xl font-semibold text-blue-950">{order.patient.fullName}</h1>
        <p className="text-sm text-slate-600">
          <Link href={`/patients/${order.patient.id}`} className="text-blue-800">
            Open patient
          </Link>
        </p>
      </div>
      <section className="rounded-lg border border-blue-100 bg-white p-4 text-sm">
        <h2 className="mb-2 font-semibold text-blue-950">Medication order</h2>
        <p>{drug ? `${drug.genericName} (${drug.brand})` : order.medicationName}</p>
        <p>
          {drug ? `${drug.strength} ${drug.form} · ${drug.drugClass} · ${money(drug.unitPrice)} each` : null}
        </p>
        <p>
          {order.dose} · {order.route} · {order.frequency} · {order.priority}
        </p>
        <p>Ordered {formatWhen(order.orderedAt)}</p>
        <p>Encounter: {order.encounter.type === "INPATIENT" ? "Inpatient" : "Outpatient"}</p>
        {order.pharmacyFill ? (
          <p>
            Pharmacy: {order.pharmacyFill.status}
            {order.pharmacyFill.verifiedAt ? ` · verified ${formatWhen(order.pharmacyFill.verifiedAt)} by ${order.pharmacyFill.verifiedBy?.name ?? ""}` : ""}
            {order.pharmacyFill.dispensedAt ? ` · dispensed ${formatWhen(order.pharmacyFill.dispensedAt)} by ${order.pharmacyFill.dispensedBy?.name ?? ""}` : ""}
            {order.pharmacyFill.quantity ? ` · quantity ${order.pharmacyFill.quantity}` : ""}
          </p>
        ) : (
          <p>Awaiting verification</p>
        )}
        {order.pharmacyFill?.status === "REJECTED" ? <p>Rejection reason: {order.pharmacyFill.rejectReason}</p> : null}
        {order.pharmacyFill?.charge ? <p>Charge {money(order.pharmacyFill.charge.amount)}</p> : null}
        {drug && order.pharmacyFill?.status !== "DISPENSED" ? <p>{stock} usable in the pharmacy store</p> : null}
      </section>
      {dispense && order.status === "ORDERED" ? (
        <section className="rounded-lg border border-blue-100 bg-white p-4">
          <h2 className="mb-3 font-semibold text-blue-950">Verify</h2>
          <p className="mb-3 text-sm text-slate-600">Decision support runs again before the order can be verified.</p>
          <VerifyForm orderId={order.id} alerts={alerts} />
        </section>
      ) : null}
      {dispense && order.pharmacyFill?.status === "VERIFIED" && drug ? (
        <section className="rounded-lg border border-blue-100 bg-white p-4">
          <h2 className="mb-3 font-semibold text-blue-950">Dispense</h2>
          <DispenseForm orderId={order.id} stock={stock} />
        </section>
      ) : null}
      {dispense && order.status !== "CANCELLED" && order.status !== "COMPLETED" ? (
        <section className="rounded-lg border border-blue-100 bg-white p-4">
          <h2 className="mb-3 font-semibold text-blue-950">Reject</h2>
          <RejectForm orderId={order.id} />
        </section>
      ) : null}
    </main>
  );
}
