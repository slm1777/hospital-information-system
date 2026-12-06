import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { formatDate, todayStamp, addDays } from "../dates";
import { EquipmentForm, EquipmentUpdateForm } from "../forms";
import { equipmentStatusLabels } from "../labels";
import { InventoryNav } from "../nav";

export default function EquipmentPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Equipment />
    </Suspense>
  );
}

async function Equipment() {
  const user = await requireModule("inventory");
  const today = todayStamp();
  const soon = addDays(today, 30);
  const [devices, stores, equipment] = await Promise.all([
    prisma.inventoryItem.findMany({ where: { category: "DEVICE" }, orderBy: { name: "asc" } }),
    prisma.store.findMany({ orderBy: { name: "asc" } }),
    prisma.equipment.findMany({
      include: { item: { select: { name: true } }, store: { select: { name: true } } },
      orderBy: { maintenanceDue: "asc" },
    }),
  ]);
  await logAction({ userId: user.id, action: "VIEW", entity: "Equipment", entityId: "list" });
  const storeOptions = stores.map((store) => ({ id: store.id, label: store.name }));

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">Equipment register</h1>
        <p className="text-sm text-slate-600">Serialized devices, where they sit, and when maintenance is due.</p>
      </div>
      <InventoryNav current="equipment" />
      <ul className="flex flex-col gap-4">
        {equipment.map((device) => {
          const state = device.maintenanceDue < today ? "Overdue" : device.maintenanceDue <= soon ? "Due soon" : "Scheduled";
          return (
            <li key={device.id} className="rounded-lg border border-blue-100 bg-white p-4">
              <p className="font-medium text-blue-950">
                {device.serialNumber} · {device.item.name}
              </p>
              <p className={`mb-3 text-sm ${state === "Overdue" ? "text-red-700" : "text-slate-600"}`}>
                {device.store.name}
                {device.locationNote ? ` · ${device.locationNote}` : ""} · {equipmentStatusLabels[device.status]} · {state}{" "}
                {formatDate(device.maintenanceDue)}
              </p>
              <EquipmentUpdateForm
                equipmentId={device.id}
                storeId={device.storeId}
                locationNote={device.locationNote}
                maintenanceDue={formatDate(device.maintenanceDue)}
                status={device.status}
                stores={storeOptions}
              />
            </li>
          );
        })}
      </ul>
      <section className="rounded-lg border border-blue-100 bg-white p-4">
        <h2 className="mb-3 font-semibold text-blue-950">Register a device</h2>
        <EquipmentForm devices={devices.map((device) => ({ id: device.id, label: device.name }))} stores={storeOptions} />
      </section>
    </main>
  );
}
