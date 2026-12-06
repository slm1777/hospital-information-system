import type { PrismaClient } from "@prisma/client";
import { formularyCatalog } from "./formulary";

function dayOffset(days: number) {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + days));
}

export async function seedInventory(prisma: PrismaClient) {
  const manager = await prisma.user.findUnique({ where: { email: "inventory@hospital.test" } });
  if (!manager) {
    throw new Error("Inventory manager is missing.");
  }
  const actorId = manager.id;

  const suppliers = [
    { name: "MedSupply", email: "orders@medsupply.test" },
    { name: "LabChem", email: "orders@labchem.test" },
    { name: "DeviceWorks", email: "orders@deviceworks.test" },
  ];
  const supplierIds = new Map<string, string>();
  for (const supplier of suppliers) {
    const saved = await prisma.supplier.upsert({
      where: { name: supplier.name },
      update: { email: supplier.email },
      create: supplier,
    });
    supplierIds.set(saved.name, saved.id);
  }

  const stores = [
    { name: "Main store", kind: "MAIN" as const },
    { name: "Pharmacy", kind: "PHARMACY" as const },
    { name: "Laboratory store", kind: "LAB" as const },
    { name: "General Ward store", kind: "WARD" as const },
    { name: "Intensive Care store", kind: "WARD" as const },
  ];
  const storeIds = new Map<string, string>();
  for (const store of stores) {
    const saved = await prisma.store.upsert({
      where: { name: store.name },
      update: { kind: store.kind },
      create: store,
    });
    storeIds.set(saved.name, saved.id);
  }

  async function ensureBatch(input: {
    itemId: string;
    storeId: string;
    batchNumber: string;
    expiryDate: Date | null;
    quantity: number;
    unitCost: number;
  }) {
    const existing = await prisma.stockBatch.findUnique({
      where: {
        itemId_storeId_batchNumber: {
          itemId: input.itemId,
          storeId: input.storeId,
          batchNumber: input.batchNumber,
        },
      },
    });
    if (existing) {
      return;
    }
    const batch = await prisma.stockBatch.create({ data: input });
    await prisma.stockMovement.create({
      data: {
        type: "RECEIPT",
        itemId: input.itemId,
        storeId: input.storeId,
        batchId: batch.id,
        quantity: input.quantity,
        side: "IN",
        note: "Opening balance",
        groupId: `opening-${batch.id}`,
        createdById: actorId,
      },
    });
  }

  const medSupply = supplierIds.get("MedSupply");
  const labChem = supplierIds.get("LabChem");
  const deviceWorks = supplierIds.get("DeviceWorks");
  const pharmacy = storeIds.get("Pharmacy");
  const main = storeIds.get("Main store");
  const lab = storeIds.get("Laboratory store");
  const ward = storeIds.get("General Ward store");
  const icu = storeIds.get("Intensive Care store");
  if (!medSupply || !labChem || !deviceWorks || !pharmacy || !main || !lab || !ward || !icu) {
    throw new Error("Inventory seed is missing a store or supplier.");
  }

  for (const entry of formularyCatalog) {
    const drug = await prisma.formularyDrug.findUnique({
      where: {
        genericName_brand_form_strength: {
          genericName: entry.genericName,
          brand: entry.brand,
          form: entry.form,
          strength: entry.strength,
        },
      },
    });
    if (!drug) {
      continue;
    }
    const name = `${entry.genericName} ${entry.strength} ${entry.form}`;
    const item = await prisma.inventoryItem.upsert({
      where: { name_category: { name, category: "MEDICINE" } },
      update: { unit: entry.form, reorderLevel: 20, supplierId: medSupply },
      create: {
        name,
        category: "MEDICINE",
        unit: entry.form,
        reorderLevel: 20,
        supplierId: medSupply,
        formularyDrugId: drug.id,
      },
    });
    const expiry = entry.genericName === "Aspirin" ? 60 : 400;
    await ensureBatch({
      itemId: item.id,
      storeId: pharmacy,
      batchNumber: entry.genericName === "Paracetamol" ? "PAR-500" : entry.genericName.slice(0, 10).toUpperCase(),
      expiryDate: dayOffset(expiry),
      quantity: entry.stock,
      unitCost: entry.unitPrice,
    });
    if (entry.genericName === "Paracetamol") {
      await ensureBatch({
        itemId: item.id,
        storeId: pharmacy,
        batchNumber: "PAR-OLD",
        expiryDate: dayOffset(-30),
        quantity: 5,
        unitCost: entry.unitPrice,
      });
    }
  }

  const gloves = await prisma.inventoryItem.upsert({
    where: { name_category: { name: "Examination gloves", category: "CONSUMABLE" } },
    update: { unit: "box", reorderLevel: 50, supplierId: medSupply },
    create: { name: "Examination gloves", category: "CONSUMABLE", unit: "box", reorderLevel: 50, supplierId: medSupply },
  });
  await ensureBatch({ itemId: gloves.id, storeId: main, batchNumber: "GLOVE-1", expiryDate: dayOffset(500), quantity: 12, unitCost: 2.5 });
  await ensureBatch({ itemId: gloves.id, storeId: ward, batchNumber: "GLOVE-1", expiryDate: dayOffset(500), quantity: 6, unitCost: 2.5 });

  const syringes = await prisma.inventoryItem.upsert({
    where: { name_category: { name: "Syringe 5 mL", category: "CONSUMABLE" } },
    update: { unit: "piece", reorderLevel: 20, supplierId: medSupply },
    create: { name: "Syringe 5 mL", category: "CONSUMABLE", unit: "piece", reorderLevel: 20, supplierId: medSupply },
  });
  await ensureBatch({ itemId: syringes.id, storeId: main, batchNumber: "SYR-5", expiryDate: dayOffset(200), quantity: 40, unitCost: 0.15 });
  await ensureBatch({ itemId: syringes.id, storeId: main, batchNumber: "SYR-OLD", expiryDate: dayOffset(-15), quantity: 3, unitCost: 0.15 });

  const glucose = await prisma.labTest.findUnique({ where: { code: "GLU-F" } });
  const hemoglobin = await prisma.labTest.findUnique({ where: { code: "HGB" } });
  if (glucose) {
    const reagent = await prisma.inventoryItem.upsert({
      where: { name_category: { name: "Glucose reagent", category: "LAB_REAGENT" } },
      update: { unit: "vial", reorderLevel: 20, supplierId: labChem, useQuantity: 1 },
      create: {
        name: "Glucose reagent",
        category: "LAB_REAGENT",
        unit: "vial",
        reorderLevel: 20,
        supplierId: labChem,
        useQuantity: 1,
        labTestId: glucose.id,
      },
    });
    await ensureBatch({ itemId: reagent.id, storeId: lab, batchNumber: "GLU-1", expiryDate: dayOffset(40), quantity: 8, unitCost: 4 });
  }
  if (hemoglobin) {
    const reagent = await prisma.inventoryItem.upsert({
      where: { name_category: { name: "Hemoglobin reagent", category: "LAB_REAGENT" } },
      update: { unit: "vial", reorderLevel: 10, supplierId: labChem, useQuantity: 1 },
      create: {
        name: "Hemoglobin reagent",
        category: "LAB_REAGENT",
        unit: "vial",
        reorderLevel: 10,
        supplierId: labChem,
        useQuantity: 1,
        labTestId: hemoglobin.id,
      },
    });
    await ensureBatch({ itemId: reagent.id, storeId: lab, batchNumber: "HGB-1", expiryDate: dayOffset(400), quantity: 40, unitCost: 3.5 });
  }

  const devices = [
    { name: "Patient monitor", storeId: icu, batch: "MON-1", cost: 1500, serial: "MON-1001", note: "ICU bay", due: 20 },
    { name: "Centrifuge", storeId: lab, batch: "CFG-1", cost: 2200, serial: "CFG-2001", note: "Main lab", due: 200 },
    { name: "Infusion pump", storeId: ward, batch: "INF-1", cost: 800, serial: "INF-3001", note: "Ward 1", due: -10 },
  ];
  for (const device of devices) {
    const item = await prisma.inventoryItem.upsert({
      where: { name_category: { name: device.name, category: "DEVICE" } },
      update: { unit: "each", reorderLevel: 1, supplierId: deviceWorks },
      create: { name: device.name, category: "DEVICE", unit: "each", reorderLevel: 1, supplierId: deviceWorks },
    });
    await ensureBatch({
      itemId: item.id,
      storeId: device.storeId,
      batchNumber: device.batch,
      expiryDate: null,
      quantity: 1,
      unitCost: device.cost,
    });
    const existing = await prisma.equipment.findUnique({ where: { serialNumber: device.serial } });
    if (!existing) {
      await prisma.equipment.create({
        data: {
          itemId: item.id,
          serialNumber: device.serial,
          storeId: device.storeId,
          locationNote: device.note,
          maintenanceDue: dayOffset(device.due),
        },
      });
    }
  }

  const openOrder = await prisma.purchaseOrder.findUnique({ where: { number: "PO-000001" } });
  if (!openOrder) {
    await prisma.purchaseOrder.create({
      data: {
        number: "PO-000001",
        supplierId: medSupply,
        createdById: actorId,
        lines: { create: { itemId: gloves.id, quantityOrdered: 100, unitCost: 2.5 } },
      },
    });
  }
}
