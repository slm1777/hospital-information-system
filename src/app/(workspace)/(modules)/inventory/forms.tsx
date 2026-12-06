"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import {
  adjustAction,
  cancelPurchaseAction,
  createItemAction,
  createPurchaseAction,
  createStoreAction,
  createSupplierAction,
  issueAction,
  receiveGoodsAction,
  receivePurchaseAction,
  registerEquipmentAction,
  transferAction,
  updateEquipmentAction,
  updateItemAction,
} from "./actions";
import { categoryLabels, equipmentStatusLabels, itemCategories, storeKindLabels, storeKinds } from "./labels";

const fieldClassName =
  "h-9 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none focus-visible:border-blue-500 focus-visible:ring-3 focus-visible:ring-blue-200";

function Feedback({ state, pending, label }: { state: { error?: string }; pending: boolean; label: string }) {
  return (
    <div className="flex flex-col gap-2">
      {state.error ? <p className="text-sm text-red-700">{state.error}</p> : null}
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : label}
        </Button>
      </div>
    </div>
  );
}

function Select({
  label,
  name,
  options,
  defaultValue,
  required = true,
}: {
  label: string;
  name: string;
  options: { id: string; label: string }[];
  defaultValue?: string;
  required?: boolean;
}) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      {label}
      <select className={fieldClassName} name={name} required={required} defaultValue={defaultValue ?? ""}>
        <option value="" disabled={required}>
          {required ? "Choose" : "None"}
        </option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function SupplierForm() {
  const [state, action, pending] = useActionState(createSupplierAction, {});
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <label className="flex flex-col gap-1.5 text-sm">
        Name
        <input className={fieldClassName} name="name" required />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Phone
        <input className={fieldClassName} name="phone" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Email
        <input className={fieldClassName} name="email" type="email" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Address
        <input className={fieldClassName} name="address" />
      </label>
      <div className="sm:col-span-2">
        <Feedback state={state} pending={pending} label="Add supplier" />
      </div>
    </form>
  );
}

export function StoreForm() {
  const [state, action, pending] = useActionState(createStoreAction, {});
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <label className="flex flex-col gap-1.5 text-sm">
        Name
        <input className={fieldClassName} name="name" required />
      </label>
      <Select label="Kind" name="kind" options={storeKinds.map((kind) => ({ id: kind, label: storeKindLabels[kind] }))} />
      <div className="sm:col-span-2">
        <Feedback state={state} pending={pending} label="Add store" />
      </div>
    </form>
  );
}

export function ItemForm({
  suppliers,
  drugs,
  tests,
}: {
  suppliers: { id: string; label: string }[];
  drugs: { id: string; label: string }[];
  tests: { id: string; label: string }[];
}) {
  const [state, action, pending] = useActionState(createItemAction, {});
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <label className="flex flex-col gap-1.5 text-sm">
        Name
        <input className={fieldClassName} name="name" required />
      </label>
      <Select label="Category" name="category" options={itemCategories.map((category) => ({ id: category, label: categoryLabels[category] }))} />
      <label className="flex flex-col gap-1.5 text-sm">
        Unit
        <input className={fieldClassName} name="unit" required />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Reorder level
        <input className={fieldClassName} name="reorderLevel" type="number" min={0} required defaultValue={0} />
      </label>
      <Select label="Supplier" name="supplierId" options={suppliers} />
      <label className="flex flex-col gap-1.5 text-sm">
        Quantity per lab test
        <input className={fieldClassName} name="useQuantity" type="number" min={1} defaultValue={1} />
      </label>
      <Select label="Formulary drug" name="formularyDrugId" options={[{ id: "none", label: "None" }, ...drugs]} />
      <Select label="Lab test" name="labTestId" options={[{ id: "none", label: "None" }, ...tests]} />
      <div className="sm:col-span-2">
        <Feedback state={state} pending={pending} label="Add item" />
      </div>
    </form>
  );
}

export function ItemUpdateForm({
  itemId,
  reorderLevel,
  supplierId,
  suppliers,
}: {
  itemId: string;
  reorderLevel: number;
  supplierId: string;
  suppliers: { id: string; label: string }[];
}) {
  const [state, action, pending] = useActionState(updateItemAction, {});
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="itemId" value={itemId} />
      <label className="flex flex-col gap-1.5 text-sm">
        Reorder level
        <input className={fieldClassName} name="reorderLevel" type="number" min={0} required defaultValue={reorderLevel} />
      </label>
      <Select label="Supplier" name="supplierId" options={suppliers} defaultValue={supplierId} />
      <div className="sm:col-span-2">
        <Feedback state={state} pending={pending} label="Save item" />
      </div>
    </form>
  );
}

export function ReceiveForm({ itemId, stores }: { itemId: string; stores: { id: string; label: string }[] }) {
  const [state, action, pending] = useActionState(receiveGoodsAction, {});
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="itemId" value={itemId} />
      <Select label="Store" name="storeId" options={stores} />
      <label className="flex flex-col gap-1.5 text-sm">
        Batch
        <input className={fieldClassName} name="batchNumber" required />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Expiry
        <input className={fieldClassName} name="expiry" type="date" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Quantity
        <input className={fieldClassName} name="quantity" type="number" min={1} required />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Unit cost
        <input className={fieldClassName} name="unitCost" type="number" min={0} step="0.01" required />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Note
        <input className={fieldClassName} name="note" />
      </label>
      <div className="sm:col-span-2">
        <Feedback state={state} pending={pending} label="Receive goods" />
      </div>
    </form>
  );
}

export function IssueForm({
  itemId,
  stores,
  departments,
}: {
  itemId: string;
  stores: { id: string; label: string }[];
  departments: { id: string; label: string }[];
}) {
  const [state, action, pending] = useActionState(issueAction, {});
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="itemId" value={itemId} />
      <Select label="Store" name="storeId" options={stores} />
      <Select label="Department" name="departmentId" options={departments} />
      <label className="flex flex-col gap-1.5 text-sm">
        Quantity
        <input className={fieldClassName} name="quantity" type="number" min={1} required />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Note
        <input className={fieldClassName} name="note" />
      </label>
      <div className="sm:col-span-2">
        <p className="text-sm text-slate-600">Issue uses the earliest expiry first and skips expired batches.</p>
        <Feedback state={state} pending={pending} label="Issue to department" />
      </div>
    </form>
  );
}

export function TransferForm({ itemId, stores }: { itemId: string; stores: { id: string; label: string }[] }) {
  const [state, action, pending] = useActionState(transferAction, {});
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="itemId" value={itemId} />
      <Select label="From store" name="fromStoreId" options={stores} />
      <Select label="To store" name="toStoreId" options={stores} />
      <label className="flex flex-col gap-1.5 text-sm">
        Quantity
        <input className={fieldClassName} name="quantity" type="number" min={1} required />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Note
        <input className={fieldClassName} name="note" />
      </label>
      <div className="sm:col-span-2">
        <Feedback state={state} pending={pending} label="Transfer" />
      </div>
    </form>
  );
}

export function AdjustForm({ itemId, batches }: { itemId: string; batches: { id: string; label: string }[] }) {
  const [state, action, pending] = useActionState(adjustAction, {});
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="itemId" value={itemId} />
      <Select label="Batch" name="batchId" options={batches} />
      <label className="flex flex-col gap-1.5 text-sm">
        Change
        <input className={fieldClassName} name="delta" type="number" required />
      </label>
      <label className="flex flex-col gap-1.5 text-sm sm:col-span-2">
        Note
        <input className={fieldClassName} name="note" />
      </label>
      <div className="sm:col-span-2">
        <Feedback state={state} pending={pending} label="Adjust stock" />
      </div>
    </form>
  );
}

export function PurchaseOrderForm({
  suppliers,
  items,
}: {
  suppliers: { id: string; label: string }[];
  items: { id: string; label: string }[];
}) {
  const [state, action, pending] = useActionState(createPurchaseAction, {});
  return (
    <form action={action} className="grid gap-3">
      <Select label="Supplier" name="supplierId" options={suppliers} />
      {[1, 2, 3].map((index) => (
        <div key={index} className="grid gap-3 sm:grid-cols-3">
          <Select label={`Item ${index}`} name={`itemId${index}`} options={items} required={index === 1} />
          <label className="flex flex-col gap-1.5 text-sm">
            Quantity
            <input className={fieldClassName} name={`quantity${index}`} type="number" min={1} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            Unit cost
            <input className={fieldClassName} name={`unitCost${index}`} type="number" min={0} step="0.01" />
          </label>
        </div>
      ))}
      <Feedback state={state} pending={pending} label="Create purchase order" />
    </form>
  );
}

export function ReceivePoForm({
  orderId,
  lines,
  stores,
}: {
  orderId: string;
  lines: { id: string; label: string }[];
  stores: { id: string; label: string }[];
}) {
  const [state, action, pending] = useActionState(receivePurchaseAction, {});
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="orderId" value={orderId} />
      <Select label="Line" name="lineId" options={lines} />
      <Select label="Store" name="storeId" options={stores} />
      <label className="flex flex-col gap-1.5 text-sm">
        Batch
        <input className={fieldClassName} name="batchNumber" required />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Expiry
        <input className={fieldClassName} name="expiry" type="date" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Quantity
        <input className={fieldClassName} name="quantity" type="number" min={1} required />
      </label>
      <div className="sm:col-span-2">
        <Feedback state={state} pending={pending} label="Receive" />
      </div>
    </form>
  );
}

export function CancelPoForm({ orderId }: { orderId: string }) {
  const [state, action, pending] = useActionState(cancelPurchaseAction, {});
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="orderId" value={orderId} />
      <Feedback state={state} pending={pending} label="Cancel order" />
    </form>
  );
}

export function EquipmentForm({
  devices,
  stores,
}: {
  devices: { id: string; label: string }[];
  stores: { id: string; label: string }[];
}) {
  const [state, action, pending] = useActionState(registerEquipmentAction, {});
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <Select label="Device" name="itemId" options={devices} />
      <label className="flex flex-col gap-1.5 text-sm">
        Serial number
        <input className={fieldClassName} name="serialNumber" required />
      </label>
      <Select label="Location" name="storeId" options={stores} />
      <label className="flex flex-col gap-1.5 text-sm">
        Location note
        <input className={fieldClassName} name="locationNote" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Maintenance due
        <input className={fieldClassName} name="maintenanceDue" type="date" required />
      </label>
      <div className="sm:col-span-2">
        <Feedback state={state} pending={pending} label="Register device" />
      </div>
    </form>
  );
}

export function EquipmentUpdateForm({
  equipmentId,
  storeId,
  locationNote,
  maintenanceDue,
  status,
  stores,
}: {
  equipmentId: string;
  storeId: string;
  locationNote: string;
  maintenanceDue: string;
  status: string;
  stores: { id: string; label: string }[];
}) {
  const [state, action, pending] = useActionState(updateEquipmentAction, {});
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="equipmentId" value={equipmentId} />
      <Select label="Location" name="storeId" options={stores} defaultValue={storeId} />
      <label className="flex flex-col gap-1.5 text-sm">
        Status
        <select className={fieldClassName} name="status" defaultValue={status}>
          {Object.entries(equipmentStatusLabels).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Location note
        <input className={fieldClassName} name="locationNote" defaultValue={locationNote} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Maintenance due
        <input className={fieldClassName} name="maintenanceDue" type="date" required defaultValue={maintenanceDue} />
      </label>
      <div className="sm:col-span-2">
        <Feedback state={state} pending={pending} label="Save device" />
      </div>
    </form>
  );
}
