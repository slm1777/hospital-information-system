import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { todayStamp } from "./dates";

type Tx = Prisma.TransactionClient;

export class InventoryStockError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InventoryStockError";
  }
}

type BatchRow = {
  id: string;
  quantity: number;
  expiryDate: Date | null;
  receivedAt: Date;
  batchNumber: string;
  unitCost: number;
};

function usableBatches(batches: BatchRow[]) {
  const today = todayStamp();
  const usable = batches.filter((batch) => batch.quantity > 0 && (!batch.expiryDate || batch.expiryDate >= today));
  usable.sort((left, right) => {
    if (left.expiryDate && right.expiryDate) {
      const gap = left.expiryDate.getTime() - right.expiryDate.getTime();
      return gap === 0 ? left.receivedAt.getTime() - right.receivedAt.getTime() : gap;
    }
    if (left.expiryDate) {
      return -1;
    }
    if (right.expiryDate) {
      return 1;
    }
    return left.receivedAt.getTime() - right.receivedAt.getTime();
  });
  return { usable, today };
}

export async function issueFefo(
  tx: Tx,
  input: {
    itemId: string;
    storeId: string;
    quantity: number;
    actorId: string;
    departmentId?: string | null;
    referenceType: string;
    referenceId: string;
    purchaseOrderId?: string | null;
    note?: string;
  },
) {
  const batches = await tx.stockBatch.findMany({
    where: { itemId: input.itemId, storeId: input.storeId, quantity: { gt: 0 } },
  });
  const { usable, today } = usableBatches(batches);
  const available = usable.reduce((sum, batch) => sum + batch.quantity, 0);
  if (available < input.quantity) {
    const expiredLeft = batches.some((batch) => batch.expiryDate && batch.expiryDate < today && batch.quantity > 0);
    throw new InventoryStockError(
      expiredLeft && available === 0
        ? "Only expired stock is left in this store."
        : "There is not enough stock in this store.",
    );
  }
  const groupId = crypto.randomUUID();
  let remaining = input.quantity;
  const movements: { id: string; quantity: number; batchId: string }[] = [];
  for (const batch of usable) {
    if (remaining === 0) {
      break;
    }
    const take = Math.min(remaining, batch.quantity);
    const claimed = await tx.stockBatch.updateMany({
      where: { id: batch.id, quantity: { gte: take } },
      data: { quantity: { decrement: take } },
    });
    if (claimed.count !== 1) {
      throw new InventoryStockError("Stock changed while it was being issued. Try again.");
    }
    const movement = await tx.stockMovement.create({
      data: {
        type: "ISSUE",
        itemId: input.itemId,
        storeId: input.storeId,
        batchId: batch.id,
        quantity: take,
        side: "OUT",
        departmentId: input.departmentId ?? null,
        referenceType: input.referenceType,
        referenceId: input.referenceId,
        note: input.note ?? "",
        groupId,
        createdById: input.actorId,
      },
    });
    movements.push({ id: movement.id, quantity: take, batchId: batch.id });
    remaining -= take;
  }
  return { groupId, movements };
}

async function destinationBatch(
  tx: Tx,
  input: {
    itemId: string;
    storeId: string;
    batchNumber: string;
    expiryDate: Date | null;
    unitCost: number;
    quantity: number;
  },
) {
  const existing = await tx.stockBatch.findUnique({
    where: {
      itemId_storeId_batchNumber: {
        itemId: input.itemId,
        storeId: input.storeId,
        batchNumber: input.batchNumber,
      },
    },
  });
  if (!existing) {
    return tx.stockBatch.create({
      data: {
        itemId: input.itemId,
        storeId: input.storeId,
        batchNumber: input.batchNumber,
        expiryDate: input.expiryDate,
        unitCost: input.unitCost,
        quantity: input.quantity,
      },
    });
  }
  const sameExpiry = (existing.expiryDate?.getTime() ?? null) === (input.expiryDate?.getTime() ?? null);
  if (!sameExpiry) {
    throw new InventoryStockError("That batch is already in the destination store with a different expiry.");
  }
  const claimed = await tx.stockBatch.updateMany({
    where: { id: existing.id },
    data: { quantity: { increment: input.quantity } },
  });
  if (claimed.count !== 1) {
    throw new InventoryStockError("The destination batch could not be updated.");
  }
  return existing;
}

export async function receiveBatch(
  tx: Tx,
  input: {
    itemId: string;
    storeId: string;
    batchNumber: string;
    expiryDate: Date | null;
    quantity: number;
    unitCost: number;
    actorId: string;
    purchaseOrderId?: string | null;
    note?: string;
  },
) {
  const batch = await destinationBatch(tx, input);
  const groupId = crypto.randomUUID();
  const movement = await tx.stockMovement.create({
    data: {
      type: "RECEIPT",
      itemId: input.itemId,
      storeId: input.storeId,
      batchId: batch.id,
      quantity: input.quantity,
      side: "IN",
      purchaseOrderId: input.purchaseOrderId ?? null,
      note: input.note ?? "",
      groupId,
      createdById: input.actorId,
    },
  });
  return { batchId: batch.id, movementId: movement.id, groupId };
}

export async function transferFefo(
  tx: Tx,
  input: { itemId: string; fromStoreId: string; toStoreId: string; quantity: number; actorId: string; note?: string },
) {
  if (input.fromStoreId === input.toStoreId) {
    throw new InventoryStockError("Choose two different stores.");
  }
  const batches = await tx.stockBatch.findMany({
    where: { itemId: input.itemId, storeId: input.fromStoreId, quantity: { gt: 0 } },
  });
  const { usable, today } = usableBatches(batches);
  const available = usable.reduce((sum, batch) => sum + batch.quantity, 0);
  if (available < input.quantity) {
    const expiredLeft = batches.some((batch) => batch.expiryDate && batch.expiryDate < today && batch.quantity > 0);
    throw new InventoryStockError(
      expiredLeft && available === 0
        ? "Only expired stock is left in the source store."
        : "There is not enough stock in the source store.",
    );
  }
  const groupId = crypto.randomUUID();
  let remaining = input.quantity;
  const movementIds: string[] = [];
  for (const batch of usable) {
    if (remaining === 0) {
      break;
    }
    const take = Math.min(remaining, batch.quantity);
    const claimed = await tx.stockBatch.updateMany({
      where: { id: batch.id, quantity: { gte: take } },
      data: { quantity: { decrement: take } },
    });
    if (claimed.count !== 1) {
      throw new InventoryStockError("Stock changed while it was being transferred. Try again.");
    }
    const destination = await destinationBatch(tx, {
      itemId: input.itemId,
      storeId: input.toStoreId,
      batchNumber: batch.batchNumber,
      expiryDate: batch.expiryDate,
      unitCost: batch.unitCost,
      quantity: take,
    });
    const out = await tx.stockMovement.create({
      data: {
        type: "TRANSFER",
        itemId: input.itemId,
        storeId: input.fromStoreId,
        batchId: batch.id,
        quantity: take,
        side: "OUT",
        counterStoreId: input.toStoreId,
        note: input.note ?? "",
        groupId,
        createdById: input.actorId,
      },
    });
    const into = await tx.stockMovement.create({
      data: {
        type: "TRANSFER",
        itemId: input.itemId,
        storeId: input.toStoreId,
        batchId: destination.id,
        quantity: take,
        side: "IN",
        counterStoreId: input.fromStoreId,
        note: input.note ?? "",
        groupId,
        createdById: input.actorId,
      },
    });
    movementIds.push(out.id, into.id);
    remaining -= take;
  }
  return { groupId, movementIds };
}

export async function adjustBatch(
  tx: Tx,
  input: { batchId: string; delta: number; actorId: string; note?: string },
) {
  const batch = await tx.stockBatch.findUnique({ where: { id: input.batchId } });
  if (!batch) {
    throw new InventoryStockError("That batch is no longer in the store.");
  }
  if (batch.quantity + input.delta < 0) {
    throw new InventoryStockError("An adjustment cannot take the batch below zero.");
  }
  const claimed = await tx.stockBatch.updateMany({
    where: { id: batch.id, quantity: batch.quantity },
    data: { quantity: { increment: input.delta } },
  });
  if (claimed.count !== 1) {
    throw new InventoryStockError("Stock changed while it was being adjusted. Try again.");
  }
  const groupId = crypto.randomUUID();
  const movement = await tx.stockMovement.create({
    data: {
      type: "ADJUSTMENT",
      itemId: batch.itemId,
      storeId: batch.storeId,
      batchId: batch.id,
      quantity: input.delta,
      note: input.note ?? "",
      groupId,
      createdById: input.actorId,
    },
  });
  return { movementId: movement.id, groupId, itemId: batch.itemId, storeId: batch.storeId };
}

export async function dispenseMedicineStock(
  tx: Tx,
  input: { formularyDrugId: string; quantity: number; actorId: string; fillId: string },
) {
  const item = await tx.inventoryItem.findUnique({ where: { formularyDrugId: input.formularyDrugId } });
  if (!item) {
    throw new InventoryStockError("This medicine is not on the inventory item master.");
  }
  const store = await tx.store.findFirst({ where: { kind: "PHARMACY" } });
  if (!store) {
    throw new InventoryStockError("The pharmacy store is not set up.");
  }
  const department = await tx.department.findUnique({ where: { name: "Pharmacy" }, select: { id: true } });
  return issueFefo(tx, {
    itemId: item.id,
    storeId: store.id,
    quantity: input.quantity,
    actorId: input.actorId,
    departmentId: department?.id ?? null,
    referenceType: "pharmacy_dispense",
    referenceId: input.fillId,
  });
}

export async function consumeLabReagent(
  tx: Tx,
  input: { labTestId: string; actorId: string; orderId: string },
) {
  const item = await tx.inventoryItem.findUnique({ where: { labTestId: input.labTestId } });
  if (!item) {
    return null;
  }
  const store = await tx.store.findFirst({ where: { kind: "LAB" } });
  if (!store) {
    throw new InventoryStockError("The laboratory store is not set up.");
  }
  const department = await tx.department.findUnique({ where: { name: "Laboratory" }, select: { id: true } });
  return issueFefo(tx, {
    itemId: item.id,
    storeId: store.id,
    quantity: item.useQuantity,
    actorId: input.actorId,
    departmentId: department?.id ?? null,
    referenceType: "lab_result",
    referenceId: input.orderId,
  });
}

async function usableInStore(db: PrismaClient | Tx, itemId: string, storeId: string) {
  const batches = await db.stockBatch.findMany({
    where: { itemId, storeId, quantity: { gt: 0 } },
    select: { quantity: true, expiryDate: true },
  });
  const today = todayStamp();
  return batches.reduce((sum, batch) => {
    if (batch.expiryDate && batch.expiryDate < today) {
      return sum;
    }
    return sum + batch.quantity;
  }, 0);
}

export async function pharmacyStockFor(formularyDrugId: string) {
  const item = await prisma.inventoryItem.findUnique({ where: { formularyDrugId }, select: { id: true } });
  const store = await prisma.store.findFirst({ where: { kind: "PHARMACY" }, select: { id: true } });
  if (!item || !store) {
    return 0;
  }
  return usableInStore(prisma, item.id, store.id);
}

export async function pharmacyStockMap() {
  const today = todayStamp();
  const batches = await prisma.stockBatch.findMany({
    where: { quantity: { gt: 0 }, store: { kind: "PHARMACY" }, item: { formularyDrugId: { not: null } } },
    select: { quantity: true, expiryDate: true, item: { select: { formularyDrugId: true } } },
  });
  const totals = new Map<string, number>();
  for (const batch of batches) {
    if (batch.expiryDate && batch.expiryDate < today) {
      continue;
    }
    const drugId = batch.item.formularyDrugId;
    if (!drugId) {
      continue;
    }
    totals.set(drugId, (totals.get(drugId) ?? 0) + batch.quantity);
  }
  return totals;
}
