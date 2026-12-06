import { logAction } from "@/lib/audit";
import type { AppRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { canManageInventory } from "./access";
import { parseDate } from "./dates";
import { itemCategories, storeKinds, type EquipmentStatusName, type ItemCategoryName, type StoreKindName } from "./labels";
import { InventoryStockError, adjustBatch, issueFefo, receiveBatch, transferFefo } from "./stock";

type Actor = { id: string; role: AppRole };

function denied() {
  return { error: "An inventory manager records stock." };
}

function ruled(error: unknown) {
  if (error instanceof InventoryStockError) {
    return { error: error.message };
  }
  return null;
}

function text(value: string, min: number, max: number, label: string) {
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) {
    return { ok: false as const, error: `Enter a ${label} under ${max} characters.` };
  }
  return { ok: true as const, value: trimmed };
}

function whole(value: string, min: number, max: number, label: string) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) {
    return { ok: false as const, error: `Enter a whole ${label} from ${min} to ${max}.` };
  }
  return { ok: true as const, value: number };
}

function cost(value: string) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0 || number > 1_000_000) {
    return { ok: false as const, error: "Enter a unit cost from 0 to 1000000." };
  }
  return { ok: true as const, value: Math.round(number * 100) / 100 };
}

function categoryOf(value: string): ItemCategoryName | null {
  return itemCategories.includes(value as ItemCategoryName) ? (value as ItemCategoryName) : null;
}

function kindOf(value: string): StoreKindName | null {
  return storeKinds.includes(value as StoreKindName) ? (value as StoreKindName) : null;
}

export async function createSupplier(actor: Actor, input: { name: string; phone: string; email: string; address: string }) {
  if (!canManageInventory(actor.role)) {
    return denied();
  }
  const name = text(input.name, 2, 120, "supplier name");
  if (!name.ok) {
    return { error: name.error };
  }
  const phone = input.phone.trim();
  const email = input.email.trim();
  const address = input.address.trim();
  if (phone.length > 40 || email.length > 120 || address.length > 200) {
    return { error: "Keep the phone, email, and address short." };
  }
  if (email && !email.includes("@")) {
    return { error: "Enter a valid supplier email." };
  }
  try {
    const supplier = await prisma.supplier.create({
      data: { name: name.value, phone, email, address },
    });
    await logAction({
      userId: actor.id,
      action: "CREATE",
      entity: "Supplier",
      entityId: supplier.id,
    });
    return { ok: true as const };
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return { error: "A supplier with that name already exists." };
    }
    throw error;
  }
}

export async function createStore(actor: Actor, input: { name: string; kind: string }) {
  if (!canManageInventory(actor.role)) {
    return denied();
  }
  const name = text(input.name, 2, 80, "store name");
  if (!name.ok) {
    return { error: name.error };
  }
  const kind = kindOf(input.kind);
  if (!kind) {
    return { error: "Choose a store kind." };
  }
  try {
    const store = await prisma.store.create({ data: { name: name.value, kind } });
    await logAction({
      userId: actor.id,
      action: "CREATE",
      entity: "Store",
      entityId: store.id,
      details: { kind },
    });
    return { ok: true as const };
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return { error: "A store with that name already exists." };
    }
    throw error;
  }
}

export async function createItem(
  actor: Actor,
  input: {
    name: string;
    category: string;
    unit: string;
    reorderLevel: string;
    supplierId: string;
    formularyDrugId: string;
    labTestId: string;
    useQuantity: string;
  },
) {
  if (!canManageInventory(actor.role)) {
    return denied();
  }
  const name = text(input.name, 2, 120, "item name");
  if (!name.ok) {
    return { error: name.error };
  }
  const category = categoryOf(input.category);
  if (!category) {
    return { error: "Choose a category." };
  }
  const unit = text(input.unit, 1, 40, "unit");
  if (!unit.ok) {
    return { error: unit.error };
  }
  const reorder = whole(input.reorderLevel, 0, 1_000_000, "reorder level");
  if (!reorder.ok) {
    return { error: reorder.error };
  }
  const supplier = await prisma.supplier.findUnique({ where: { id: input.supplierId }, select: { id: true } });
  if (!supplier) {
    return { error: "Choose a supplier." };
  }
  const formularyDrugId = input.formularyDrugId.trim() === "none" ? "" : input.formularyDrugId.trim();
  const labTestId = input.labTestId.trim() === "none" ? "" : input.labTestId.trim();
  if (formularyDrugId && category !== "MEDICINE") {
    return { error: "Only a medicine can link to the formulary." };
  }
  if (labTestId && category !== "LAB_REAGENT") {
    return { error: "Only a lab reagent can link to a lab test." };
  }
  const use = whole(input.useQuantity || "1", 1, 1000, "quantity per test");
  if (!use.ok) {
    return { error: use.error };
  }
  if (formularyDrugId) {
    const drug = await prisma.formularyDrug.findUnique({ where: { id: formularyDrugId }, select: { id: true, inventoryItem: { select: { id: true } } } });
    if (!drug || drug.inventoryItem) {
      return { error: "Choose a formulary drug that is not already linked." };
    }
  }
  if (labTestId) {
    const test = await prisma.labTest.findUnique({ where: { id: labTestId }, select: { id: true, reagent: { select: { id: true } } } });
    if (!test || test.reagent) {
      return { error: "Choose a lab test that is not already linked." };
    }
  }
  try {
    const item = await prisma.inventoryItem.create({
      data: {
        name: name.value,
        category,
        unit: unit.value,
        reorderLevel: reorder.value,
        supplierId: supplier.id,
        formularyDrugId: formularyDrugId || null,
        labTestId: labTestId || null,
        useQuantity: category === "LAB_REAGENT" ? use.value : 1,
      },
    });
    await logAction({
      userId: actor.id,
      action: "CREATE",
      entity: "InventoryItem",
      entityId: item.id,
      details: { category, supplierId: supplier.id },
    });
    return { ok: true as const, itemId: item.id };
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return { error: "That item name or catalog link is already in use." };
    }
    throw error;
  }
}

export async function updateItem(actor: Actor, input: { itemId: string; reorderLevel: string; supplierId: string }) {
  if (!canManageInventory(actor.role)) {
    return denied();
  }
  const reorder = whole(input.reorderLevel, 0, 1_000_000, "reorder level");
  if (!reorder.ok) {
    return { error: reorder.error };
  }
  const supplier = await prisma.supplier.findUnique({ where: { id: input.supplierId }, select: { id: true } });
  if (!supplier) {
    return { error: "Choose a supplier." };
  }
  const item = await prisma.inventoryItem.findUnique({ where: { id: input.itemId }, select: { id: true } });
  if (!item) {
    return { error: "This item is no longer on the master." };
  }
  await prisma.inventoryItem.update({
    where: { id: item.id },
    data: { reorderLevel: reorder.value, supplierId: supplier.id },
  });
  await logAction({
    userId: actor.id,
    action: "UPDATE",
    entity: "InventoryItem",
    entityId: item.id,
    details: { reorderLevel: reorder.value, supplierId: supplier.id },
  });
  return { ok: true as const };
}

export async function receiveGoods(
  actor: Actor,
  input: { itemId: string; storeId: string; batchNumber: string; expiry: string; quantity: string; unitCost: string; note: string },
) {
  if (!canManageInventory(actor.role)) {
    return denied();
  }
  const prepared = await prepareReceipt(input);
  if ("error" in prepared) {
    return prepared;
  }
  try {
    const saved = await prisma.$transaction((tx) => receiveBatch(tx, { ...prepared, actorId: actor.id }));
    await logAction({
      userId: actor.id,
      action: "CREATE",
      entity: "StockMovement",
      entityId: saved.movementId,
      details: { type: "RECEIPT", itemId: prepared.itemId, storeId: prepared.storeId, quantity: prepared.quantity },
    });
    return { ok: true as const };
  } catch (error) {
    const known = ruled(error);
    if (known) {
      return known;
    }
    throw error;
  }
}

async function prepareReceipt(input: { itemId: string; storeId: string; batchNumber: string; expiry: string; quantity: string; unitCost: string; note: string }) {
  const item = await prisma.inventoryItem.findUnique({ where: { id: input.itemId } });
  const store = await prisma.store.findUnique({ where: { id: input.storeId }, select: { id: true } });
  if (!item || !store) {
    return { error: "Choose an item and a store." };
  }
  const batchNumber = text(input.batchNumber, 1, 40, "batch number");
  if (!batchNumber.ok) {
    return { error: batchNumber.error };
  }
  const quantity = whole(input.quantity, 1, 100_000, "quantity");
  if (!quantity.ok) {
    return { error: quantity.error };
  }
  const unitCost = cost(input.unitCost);
  if (!unitCost.ok) {
    return { error: unitCost.error };
  }
  const note = input.note.trim();
  if (note.length > 200) {
    return { error: "Keep the note under 200 characters." };
  }
  const expiryDate = input.expiry.trim() ? parseDate(input.expiry) : null;
  if (input.expiry.trim() && !expiryDate) {
    return { error: "Enter a valid expiry date." };
  }
  if ((item.category === "MEDICINE" || item.category === "LAB_REAGENT") && !expiryDate) {
    return { error: "Medicines and reagents need an expiry date." };
  }
  return {
    itemId: item.id,
    storeId: store.id,
    batchNumber: batchNumber.value,
    expiryDate,
    quantity: quantity.value,
    unitCost: unitCost.value,
    note,
  };
}

export async function issueToDepartment(
  actor: Actor,
  input: { itemId: string; storeId: string; departmentId: string; quantity: string; note: string },
) {
  if (!canManageInventory(actor.role)) {
    return denied();
  }
  const quantity = whole(input.quantity, 1, 100_000, "quantity");
  if (!quantity.ok) {
    return { error: quantity.error };
  }
  const note = input.note.trim();
  if (note.length > 200) {
    return { error: "Keep the note under 200 characters." };
  }
  const [item, store, department] = await Promise.all([
    prisma.inventoryItem.findUnique({ where: { id: input.itemId }, select: { id: true } }),
    prisma.store.findUnique({ where: { id: input.storeId }, select: { id: true } }),
    prisma.department.findUnique({ where: { id: input.departmentId }, select: { id: true } }),
  ]);
  if (!item || !store || !department) {
    return { error: "Choose an item, a store, and a department." };
  }
  try {
    const saved = await prisma.$transaction((tx) =>
      issueFefo(tx, {
        itemId: item.id,
        storeId: store.id,
        quantity: quantity.value,
        actorId: actor.id,
        departmentId: department.id,
        referenceType: "department_issue",
        referenceId: department.id,
        note,
      }),
    );
    await logAction({
      userId: actor.id,
      action: "CREATE",
      entity: "StockMovement",
      entityId: saved.groupId,
      details: { type: "ISSUE", itemId: item.id, storeId: store.id, quantity: quantity.value, departmentId: department.id },
    });
    return { ok: true as const };
  } catch (error) {
    const known = ruled(error);
    if (known) {
      return known;
    }
    throw error;
  }
}

export async function transferBetweenStores(
  actor: Actor,
  input: { itemId: string; fromStoreId: string; toStoreId: string; quantity: string; note: string },
) {
  if (!canManageInventory(actor.role)) {
    return denied();
  }
  const quantity = whole(input.quantity, 1, 100_000, "quantity");
  if (!quantity.ok) {
    return { error: quantity.error };
  }
  const note = input.note.trim();
  if (note.length > 200) {
    return { error: "Keep the note under 200 characters." };
  }
  const item = await prisma.inventoryItem.findUnique({ where: { id: input.itemId }, select: { id: true } });
  if (!item) {
    return { error: "Choose an item." };
  }
  try {
    const saved = await prisma.$transaction((tx) =>
      transferFefo(tx, {
        itemId: item.id,
        fromStoreId: input.fromStoreId,
        toStoreId: input.toStoreId,
        quantity: quantity.value,
        actorId: actor.id,
        note,
      }),
    );
    await logAction({
      userId: actor.id,
      action: "CREATE",
      entity: "StockMovement",
      entityId: saved.groupId,
      details: { type: "TRANSFER", itemId: item.id, fromStoreId: input.fromStoreId, toStoreId: input.toStoreId, quantity: quantity.value },
    });
    return { ok: true as const };
  } catch (error) {
    const known = ruled(error);
    if (known) {
      return known;
    }
    throw error;
  }
}

export async function adjustStock(actor: Actor, input: { batchId: string; delta: string; note: string }) {
  if (!canManageInventory(actor.role)) {
    return denied();
  }
  const delta = Number(input.delta);
  if (!Number.isInteger(delta) || delta === 0 || delta < -100_000 || delta > 100_000) {
    return { error: "Enter a whole adjustment from -100000 to 100000, other than zero." };
  }
  const note = input.note.trim();
  if (note.length > 200) {
    return { error: "Keep the note under 200 characters." };
  }
  try {
    const saved = await prisma.$transaction((tx) => adjustBatch(tx, { batchId: input.batchId, delta, actorId: actor.id, note }));
    await logAction({
      userId: actor.id,
      action: "CREATE",
      entity: "StockMovement",
      entityId: saved.movementId,
      details: { type: "ADJUSTMENT", itemId: saved.itemId, storeId: saved.storeId, quantity: delta },
    });
    return { ok: true as const };
  } catch (error) {
    const known = ruled(error);
    if (known) {
      return known;
    }
    throw error;
  }
}

export async function createPurchaseOrder(
  actor: Actor,
  input: { supplierId: string; lines: { itemId: string; quantity: string; unitCost: string }[] },
) {
  if (!canManageInventory(actor.role)) {
    return denied();
  }
  const supplier = await prisma.supplier.findUnique({ where: { id: input.supplierId }, select: { id: true } });
  if (!supplier) {
    return { error: "Choose a supplier." };
  }
  const lines: { itemId: string; quantityOrdered: number; unitCost: number }[] = [];
  for (const line of input.lines) {
    if (!line.itemId.trim() && !line.quantity.trim() && !line.unitCost.trim()) {
      continue;
    }
    const item = await prisma.inventoryItem.findUnique({ where: { id: line.itemId }, select: { id: true, supplierId: true } });
    if (!item || item.supplierId !== supplier.id) {
      return { error: "Each line must be an item from the chosen supplier." };
    }
    const quantity = whole(line.quantity, 1, 100_000, "order quantity");
    if (!quantity.ok) {
      return { error: quantity.error };
    }
    const unitCost = cost(line.unitCost);
    if (!unitCost.ok) {
      return { error: unitCost.error };
    }
    if (lines.some((saved) => saved.itemId === item.id)) {
      return { error: "Each item can appear once on the order." };
    }
    lines.push({ itemId: item.id, quantityOrdered: quantity.value, unitCost: unitCost.value });
  }
  if (lines.length === 0) {
    return { error: "Add at least one line." };
  }
  const order = await prisma.$transaction(async (tx) => {
    const latest = await tx.purchaseOrder.findFirst({ orderBy: { number: "desc" }, select: { number: true } });
    const sequence = latest ? Number(latest.number.replace(/\D/g, "")) + 1 : 1;
    return tx.purchaseOrder.create({
      data: {
        number: `PO-${String(sequence).padStart(6, "0")}`,
        supplierId: supplier.id,
        createdById: actor.id,
        lines: { create: lines },
      },
    });
  });
  await logAction({
    userId: actor.id,
    action: "CREATE",
    entity: "PurchaseOrder",
    entityId: order.id,
    details: { number: order.number, supplierId: supplier.id },
  });
  return { ok: true as const, orderId: order.id };
}

export async function receivePurchase(
  actor: Actor,
  input: { lineId: string; storeId: string; batchNumber: string; expiry: string; quantity: string },
) {
  if (!canManageInventory(actor.role)) {
    return denied();
  }
  const line = await prisma.purchaseLine.findUnique({
    where: { id: input.lineId },
    include: { order: true, item: true },
  });
  if (!line || line.order.status === "CANCELLED" || line.order.status === "RECEIVED") {
    return { error: "This purchase order can no longer be received." };
  }
  const quantity = whole(input.quantity, 1, 100_000, "quantity");
  if (!quantity.ok) {
    return { error: quantity.error };
  }
  if (line.quantityReceived + quantity.value > line.quantityOrdered) {
    return { error: "That quantity is more than the order still has open." };
  }
  const prepared = await prepareReceipt({
    itemId: line.itemId,
    storeId: input.storeId,
    batchNumber: input.batchNumber,
    expiry: input.expiry,
    quantity: input.quantity,
    unitCost: String(line.unitCost),
    note: "",
  });
  if ("error" in prepared) {
    return prepared;
  }
  try {
    const saved = await prisma.$transaction(async (tx) => {
      const received = await receiveBatch(tx, { ...prepared, actorId: actor.id, purchaseOrderId: line.orderId, note: line.order.number });
      const updated = await tx.purchaseLine.update({
        where: { id: line.id },
        data: { quantityReceived: { increment: quantity.value } },
      });
      const siblings = await tx.purchaseLine.findMany({ where: { orderId: line.orderId } });
      const complete = siblings.every((sibling) =>
        sibling.id === updated.id ? updated.quantityReceived >= sibling.quantityOrdered : sibling.quantityReceived >= sibling.quantityOrdered,
      );
      await tx.purchaseOrder.update({
        where: { id: line.orderId },
        data: { status: complete ? "RECEIVED" : "PARTIAL" },
      });
      return { ...received, status: complete ? "RECEIVED" : "PARTIAL" };
    });
    await logAction({
      userId: actor.id,
      action: "UPDATE",
      entity: "PurchaseOrder",
      entityId: line.orderId,
      details: { status: saved.status, quantity: quantity.value, itemId: line.itemId },
    });
    await logAction({
      userId: actor.id,
      action: "CREATE",
      entity: "StockMovement",
      entityId: saved.movementId,
      details: { type: "RECEIPT", itemId: line.itemId, storeId: prepared.storeId, quantity: quantity.value, purchaseOrderId: line.orderId },
    });
    return { ok: true as const };
  } catch (error) {
    const known = ruled(error);
    if (known) {
      return known;
    }
    throw error;
  }
}

export async function cancelPurchase(actor: Actor, orderId: string) {
  if (!canManageInventory(actor.role)) {
    return denied();
  }
  const order = await prisma.purchaseOrder.findUnique({ where: { id: orderId }, include: { lines: true } });
  if (!order || order.status === "CANCELLED" || order.status === "RECEIVED") {
    return { error: "This purchase order can no longer be cancelled." };
  }
  if (order.lines.some((line) => line.quantityReceived > 0)) {
    return { error: "A purchase order with a receipt stays open until the rest arrives." };
  }
  await prisma.purchaseOrder.update({ where: { id: order.id }, data: { status: "CANCELLED" } });
  await logAction({
    userId: actor.id,
    action: "UPDATE",
    entity: "PurchaseOrder",
    entityId: order.id,
    details: { status: "CANCELLED" },
  });
  return { ok: true as const };
}

export async function registerEquipment(
  actor: Actor,
  input: { itemId: string; serialNumber: string; storeId: string; locationNote: string; maintenanceDue: string },
) {
  if (!canManageInventory(actor.role)) {
    return denied();
  }
  const item = await prisma.inventoryItem.findUnique({ where: { id: input.itemId } });
  if (!item || item.category !== "DEVICE") {
    return { error: "Choose a device from the item master." };
  }
  const store = await prisma.store.findUnique({ where: { id: input.storeId }, select: { id: true } });
  if (!store) {
    return { error: "Choose the device location." };
  }
  const serial = text(input.serialNumber, 2, 40, "serial number");
  if (!serial.ok) {
    return { error: serial.error };
  }
  const locationNote = input.locationNote.trim();
  if (locationNote.length > 80) {
    return { error: "Keep the location note under 80 characters." };
  }
  const maintenanceDue = parseDate(input.maintenanceDue);
  if (!maintenanceDue) {
    return { error: "Enter the maintenance due date." };
  }
  try {
    const equipment = await prisma.equipment.create({
      data: {
        itemId: item.id,
        serialNumber: serial.value,
        storeId: store.id,
        locationNote,
        maintenanceDue,
      },
    });
    await logAction({
      userId: actor.id,
      action: "CREATE",
      entity: "Equipment",
      entityId: equipment.id,
      details: { itemId: item.id, storeId: store.id, serialNumber: serial.value },
    });
    return { ok: true as const };
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return { error: "That serial number is already registered." };
    }
    throw error;
  }
}

export async function updateEquipment(
  actor: Actor,
  input: { equipmentId: string; storeId: string; locationNote: string; maintenanceDue: string; status: string },
) {
  if (!canManageInventory(actor.role)) {
    return denied();
  }
  const equipment = await prisma.equipment.findUnique({ where: { id: input.equipmentId }, select: { id: true } });
  const store = await prisma.store.findUnique({ where: { id: input.storeId }, select: { id: true } });
  if (!equipment || !store) {
    return { error: "This device is no longer on the register." };
  }
  if (input.status !== "IN_SERVICE" && input.status !== "OUT_OF_SERVICE") {
    return { error: "Choose a status." };
  }
  const status: EquipmentStatusName = input.status;
  const locationNote = input.locationNote.trim();
  if (locationNote.length > 80) {
    return { error: "Keep the location note under 80 characters." };
  }
  const maintenanceDue = parseDate(input.maintenanceDue);
  if (!maintenanceDue) {
    return { error: "Enter the maintenance due date." };
  }
  await prisma.equipment.update({
    where: { id: equipment.id },
    data: { storeId: store.id, locationNote, maintenanceDue, status },
  });
  await logAction({
    userId: actor.id,
    action: "UPDATE",
    entity: "Equipment",
    entityId: equipment.id,
    details: { storeId: store.id, status },
  });
  return { ok: true as const };
}
