"use server";

import { redirect } from "next/navigation";
import { requireModule } from "@/lib/session";
import { canManageInventory } from "./access";
import {
  adjustStock,
  cancelPurchase,
  createItem,
  createPurchaseOrder,
  createStore,
  createSupplier,
  issueToDepartment,
  receiveGoods,
  receivePurchase,
  registerEquipment,
  transferBetweenStores,
  updateEquipment,
  updateItem,
} from "./records";

async function manager() {
  const user = await requireModule("inventory");
  if (!canManageInventory(user.role)) {
    redirect("/access-denied");
  }
  return user;
}

export async function createSupplierAction(_state: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const user = await manager();
  const result = await createSupplier(user, {
    name: String(formData.get("name") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    email: String(formData.get("email") ?? ""),
    address: String(formData.get("address") ?? ""),
  });
  if ("error" in result && result.error) {
    return { error: result.error };
  }
  redirect("/inventory/suppliers");
}

export async function createStoreAction(_state: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const user = await manager();
  const result = await createStore(user, {
    name: String(formData.get("name") ?? ""),
    kind: String(formData.get("kind") ?? ""),
  });
  if ("error" in result && result.error) {
    return { error: result.error };
  }
  redirect("/inventory/stores");
}

export async function createItemAction(_state: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const user = await manager();
  const result = await createItem(user, {
    name: String(formData.get("name") ?? ""),
    category: String(formData.get("category") ?? ""),
    unit: String(formData.get("unit") ?? ""),
    reorderLevel: String(formData.get("reorderLevel") ?? ""),
    supplierId: String(formData.get("supplierId") ?? ""),
    formularyDrugId: String(formData.get("formularyDrugId") ?? ""),
    labTestId: String(formData.get("labTestId") ?? ""),
    useQuantity: String(formData.get("useQuantity") ?? "1"),
  });
  if ("error" in result && result.error) {
    return { error: result.error };
  }
  redirect("/inventory/items");
}

export async function updateItemAction(_state: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const user = await manager();
  const itemId = String(formData.get("itemId") ?? "");
  const result = await updateItem(user, {
    itemId,
    reorderLevel: String(formData.get("reorderLevel") ?? ""),
    supplierId: String(formData.get("supplierId") ?? ""),
  });
  if ("error" in result && result.error) {
    return { error: result.error };
  }
  redirect(`/inventory/items/${itemId}`);
}

export async function receiveGoodsAction(_state: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const user = await manager();
  const itemId = String(formData.get("itemId") ?? "");
  const result = await receiveGoods(user, {
    itemId,
    storeId: String(formData.get("storeId") ?? ""),
    batchNumber: String(formData.get("batchNumber") ?? ""),
    expiry: String(formData.get("expiry") ?? ""),
    quantity: String(formData.get("quantity") ?? ""),
    unitCost: String(formData.get("unitCost") ?? ""),
    note: String(formData.get("note") ?? ""),
  });
  if ("error" in result && result.error) {
    return { error: result.error };
  }
  redirect(`/inventory/items/${itemId}`);
}

export async function issueAction(_state: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const user = await manager();
  const itemId = String(formData.get("itemId") ?? "");
  const result = await issueToDepartment(user, {
    itemId,
    storeId: String(formData.get("storeId") ?? ""),
    departmentId: String(formData.get("departmentId") ?? ""),
    quantity: String(formData.get("quantity") ?? ""),
    note: String(formData.get("note") ?? ""),
  });
  if ("error" in result && result.error) {
    return { error: result.error };
  }
  redirect(`/inventory/items/${itemId}`);
}

export async function transferAction(_state: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const user = await manager();
  const itemId = String(formData.get("itemId") ?? "");
  const result = await transferBetweenStores(user, {
    itemId,
    fromStoreId: String(formData.get("fromStoreId") ?? ""),
    toStoreId: String(formData.get("toStoreId") ?? ""),
    quantity: String(formData.get("quantity") ?? ""),
    note: String(formData.get("note") ?? ""),
  });
  if ("error" in result && result.error) {
    return { error: result.error };
  }
  redirect(`/inventory/items/${itemId}`);
}

export async function adjustAction(_state: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const user = await manager();
  const itemId = String(formData.get("itemId") ?? "");
  const result = await adjustStock(user, {
    batchId: String(formData.get("batchId") ?? ""),
    delta: String(formData.get("delta") ?? ""),
    note: String(formData.get("note") ?? ""),
  });
  if ("error" in result && result.error) {
    return { error: result.error };
  }
  redirect(`/inventory/items/${itemId}`);
}

export async function createPurchaseAction(_state: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const user = await manager();
  const result = await createPurchaseOrder(user, {
    supplierId: String(formData.get("supplierId") ?? ""),
    lines: [1, 2, 3].map((index) => ({
      itemId: String(formData.get(`itemId${index}`) ?? ""),
      quantity: String(formData.get(`quantity${index}`) ?? ""),
      unitCost: String(formData.get(`unitCost${index}`) ?? ""),
    })),
  });
  if ("error" in result && result.error) {
    return { error: result.error };
  }
  if (!("orderId" in result)) {
    return { error: "The purchase order was not created." };
  }
  redirect(`/inventory/orders/${result.orderId}`);
}

export async function receivePurchaseAction(_state: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const user = await manager();
  const orderId = String(formData.get("orderId") ?? "");
  const result = await receivePurchase(user, {
    lineId: String(formData.get("lineId") ?? ""),
    storeId: String(formData.get("storeId") ?? ""),
    batchNumber: String(formData.get("batchNumber") ?? ""),
    expiry: String(formData.get("expiry") ?? ""),
    quantity: String(formData.get("quantity") ?? ""),
  });
  if ("error" in result && result.error) {
    return { error: result.error };
  }
  redirect(`/inventory/orders/${orderId}`);
}

export async function cancelPurchaseAction(_state: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const user = await manager();
  const orderId = String(formData.get("orderId") ?? "");
  const result = await cancelPurchase(user, orderId);
  if ("error" in result && result.error) {
    return { error: result.error };
  }
  redirect(`/inventory/orders/${orderId}`);
}

export async function registerEquipmentAction(_state: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const user = await manager();
  const result = await registerEquipment(user, {
    itemId: String(formData.get("itemId") ?? ""),
    serialNumber: String(formData.get("serialNumber") ?? ""),
    storeId: String(formData.get("storeId") ?? ""),
    locationNote: String(formData.get("locationNote") ?? ""),
    maintenanceDue: String(formData.get("maintenanceDue") ?? ""),
  });
  if ("error" in result && result.error) {
    return { error: result.error };
  }
  redirect("/inventory/equipment");
}

export async function updateEquipmentAction(_state: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const user = await manager();
  const result = await updateEquipment(user, {
    equipmentId: String(formData.get("equipmentId") ?? ""),
    storeId: String(formData.get("storeId") ?? ""),
    locationNote: String(formData.get("locationNote") ?? ""),
    maintenanceDue: String(formData.get("maintenanceDue") ?? ""),
    status: String(formData.get("status") ?? ""),
  });
  if ("error" in result && result.error) {
    return { error: result.error };
  }
  redirect("/inventory/equipment");
}
