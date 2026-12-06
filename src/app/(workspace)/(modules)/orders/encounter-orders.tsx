import { logAction } from "@/lib/audit";
import type { AppRole } from "@/lib/permissions";
import { canAccessModule } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { canPlaceOrder } from "./access";
import { cancelOrderAction } from "./actions";
import { LabOrderForm, MedicationOrderForm, RadiologyOrderForm } from "./forms";
import { orderItemLabel } from "./item";
import { formatPrice, modalityLabels, orderPriorityLabels, orderStatusLabels, type ModalityName, type OrderPriorityName, type OrderStatusName } from "./labels";
import { ageGroupFor, formatWhen } from "./time";

export async function EncounterOrders({
  patientId,
  encounterId,
  dateOfBirth,
  sex,
  role,
  viewerId,
  error,
}: {
  patientId: string;
  encounterId: string;
  dateOfBirth: Date;
  sex: "FEMALE" | "MALE" | "UNKNOWN";
  role: AppRole;
  viewerId: string;
  error?: string;
}) {
  if (!canAccessModule(role, "orders")) {
    return (
      <section className="rounded-lg border border-blue-100 bg-white p-4">
        <h2 className="mb-3 text-lg font-semibold text-blue-950">Orders</h2>
        <p className="text-sm text-slate-600">Doctors and nurses keep orders on this encounter.</p>
      </section>
    );
  }

  const ageGroup = ageGroupFor(dateOfBirth);
  const [orders, tests, exams, drugs] = await Promise.all([
    prisma.order.findMany({
      where: { encounterId },
      orderBy: { orderedAt: "desc" },
      include: {
        labTest: { select: { name: true, code: true } },
        radiologyExam: { select: { name: true, modality: true } },
        orderedBy: { select: { name: true } },
      },
    }),
    prisma.labTest.findMany({
      orderBy: { name: "asc" },
      include: { ranges: { where: { ageGroup, ...(sex === "UNKNOWN" ? {} : { sex }) } } },
    }),
    prisma.radiologyExam.findMany({ orderBy: [{ modality: "asc" }, { name: "asc" }] }),
    prisma.formularyDrug.findMany({ orderBy: [{ genericName: "asc" }, { strength: "asc" }] }),
  ]);
  await logAction({
    userId: viewerId,
    action: "VIEW",
    entity: "Order",
    entityId: encounterId,
    details: { patientId, scope: "encounter" },
  });
  const place = canPlaceOrder(role);
  const returnTo = `/patients/${patientId}/emr/encounters/${encounterId}`;

  return (
    <section className="rounded-lg border border-blue-100 bg-white p-4">
      <h2 className="mb-3 text-lg font-semibold text-blue-950">Orders</h2>
      {error ? <p className="mb-3 text-sm text-destructive">{error}</p> : null}
      {orders.length === 0 ? (
        <p className="mb-4 text-sm text-slate-600">No orders on this encounter.</p>
      ) : (
        <ul className="mb-4 flex flex-col gap-3">
          {orders.map((order) => (
            <li key={order.id} className="rounded-md border border-blue-50 px-3 py-2 text-sm">
              <p className="font-medium text-blue-950">{orderItemLabel(order)}</p>
              <p className="text-slate-600">
                {orderPriorityLabels[order.priority as OrderPriorityName]} · {orderStatusLabels[order.status as OrderStatusName]} ·{" "}
                {order.orderedBy.name} · {formatWhen(order.orderedAt)}
              </p>
              {order.clinicalNotes ? <p className="mt-1 whitespace-pre-wrap text-slate-700">{order.clinicalNotes}</p> : null}
              {place && order.status === "ORDERED" ? (
                <form action={cancelOrderAction} className="mt-2">
                  <input type="hidden" name="orderId" value={order.id} />
                  <input type="hidden" name="returnTo" value={returnTo} />
                  <button type="submit" className="text-blue-800">
                    Cancel order
                  </button>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {place ? (
        <div className="grid gap-6 border-t border-blue-50 pt-4">
          <div>
            <h3 className="mb-2 font-semibold text-blue-950">Lab</h3>
            <LabOrderForm
              patientId={patientId}
              encounterId={encounterId}
              tests={tests.map((test) => {
                const range = sex === "UNKNOWN" ? null : test.ranges.find((item) => item.sex === sex);
                const reference = range ? `${range.low}–${range.high} ${test.unit}` : `${test.unit}, no range for this age group`;
                return { id: test.id, label: `${test.name} (${test.code}) · ${reference} · ${formatPrice(test.price)}` };
              })}
            />
          </div>
          <div>
            <h3 className="mb-2 font-semibold text-blue-950">Radiology</h3>
            <RadiologyOrderForm
              patientId={patientId}
              encounterId={encounterId}
              exams={exams.map((exam) => ({
                id: exam.id,
                label: `${modalityLabels[exam.modality as ModalityName]} ${exam.name} · ${exam.bodyPart} · ${formatPrice(exam.price)}`,
              }))}
            />
          </div>
          <div>
            <h3 className="mb-2 font-semibold text-blue-950">Medication</h3>
            <MedicationOrderForm
              patientId={patientId}
              encounterId={encounterId}
              drugs={drugs.map((drug) => ({
                id: drug.id,
                label: `${drug.genericName} (${drug.brand}) ${drug.strength} ${drug.form} · ${formatPrice(drug.unitPrice)}`,
              }))}
            />
          </div>
        </div>
      ) : null}
    </section>
  );
}
