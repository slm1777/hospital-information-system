import Link from "next/link";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { orderItemLabel } from "./item";
import { orderPriorityLabels, orderStatusLabels, orderTypeLabels, type OrderPriorityName, type OrderStatusName, type OrderTypeName } from "./labels";
import { formatWhen } from "./time";

export async function PatientOrders({
  patientId,
  viewerId,
}: {
  patientId: string;
  viewerId: string;
}) {
  const orders = await prisma.order.findMany({
    where: { patientId },
    orderBy: { orderedAt: "desc" },
    include: {
      labTest: { select: { name: true, code: true } },
      radiologyExam: { select: { name: true, modality: true } },
      orderedBy: { select: { name: true } },
      encounter: { select: { id: true } },
    },
  });
  await logAction({
    userId: viewerId,
    action: "VIEW",
    entity: "Order",
    entityId: patientId,
    details: { scope: "patient" },
  });

  if (orders.length === 0) {
    return <p className="text-sm text-slate-600">No orders for this patient.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-blue-100 bg-white">
      <table className="w-full border-collapse text-left text-sm">
        <thead className="bg-blue-50 text-blue-950">
          <tr>
            {["When", "Type", "Order", "Priority", "Status", "Ordered by"].map((header) => (
              <th key={header} className="px-3 py-2 font-medium">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {orders.map((order) => (
            <tr key={order.id} className="border-t border-blue-50">
              <td className="px-3 py-2">
                <Link href={`/patients/${patientId}/emr/encounters/${order.encounter.id}`} className="font-medium text-blue-800">
                  {formatWhen(order.orderedAt)}
                </Link>
              </td>
              <td className="px-3 py-2">{orderTypeLabels[order.type as OrderTypeName]}</td>
              <td className="px-3 py-2">{orderItemLabel(order)}</td>
              <td className="px-3 py-2">{orderPriorityLabels[order.priority as OrderPriorityName]}</td>
              <td className="px-3 py-2">{orderStatusLabels[order.status as OrderStatusName]}</td>
              <td className="px-3 py-2">{order.orderedBy.name}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
